import logging
import math
import time
from typing import Any, Dict, List, Optional, Tuple
import httpx
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import and_, or_
from sqlalchemy.orm import Session, joinedload

from app.core.config import get_settings
from app.core.security import get_current_user, get_optional_user
from app.database.session import get_db
from app.models.models import User
from app.models.tourism import (
    DestinationCategory,
    DestinationFavorite,
    IndianState,
    Region,
    TourismDestination,
    UnionTerritory,
)
from app.schemas.tourism import (
    DestinationDetailResponse,
    DivisionDetailSchema,
    DivisionSummarySchema,
    FavoriteToggleResponse,
    LiveDiscoveryResponse,
    PaginatedDestinationsResponse,
    RegionSummarySchema,
    TourismDestinationSchema,
    TourismSummaryResponse,
)
from app.services.maps_provider import get_maps_provider

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/tourism", tags=["India Tourism Explorer"])

# Simple TTL cache (15 minutes) for live Google Places queries per state/filter
_LIVE_DISCOVERY_CACHE: Dict[Tuple[str, str], Tuple[float, List[dict], str]] = {}
_CACHE_TTL_SECONDS = 900.0


def _get_user_fav_ids(user: Optional[User], db: Session) -> set[int]:
    if not user:
        return set()
    rows = db.query(DestinationFavorite.destination_id).filter(DestinationFavorite.user_id == user.id).all()
    return {r[0] for r in rows}


def _to_dest_schema(dest: TourismDestination, fav_ids: set[int]) -> TourismDestinationSchema:
    item = TourismDestinationSchema.model_validate(dest)
    item.is_favorite = dest.id in fav_ids
    return item


def _build_division_summary(div: Any, div_type: str, count: int) -> DivisionSummarySchema:
    return DivisionSummarySchema(
        id=div.id,
        slug=div.slug,
        name=div.name,
        division_type=div_type,
        region_name=div.region.name if div.region else "NORTH INDIA",
        capital=div.capital,
        intro=div.intro,
        hero_image=div.hero_image,
        latitude=div.latitude,
        longitude=div.longitude,
        destination_count=count,
        popular_attractions=list(div.popular_attractions or []),
    )


@router.get("/summary", response_model=TourismSummaryResponse)
def get_tourism_summary(db: Session = Depends(get_db)):
    settings = get_settings()
    regions = db.query(Region).order_by(Region.id).all()
    states = db.query(IndianState).options(joinedload(IndianState.region)).all()
    uts = db.query(UnionTerritory).options(joinedload(UnionTerritory.region)).all()
    cats = db.query(DestinationCategory).order_by(DestinationCategory.id).all()
    total_dests = db.query(TourismDestination).count()

    reg_summaries = []
    for r in regions:
        div_count = sum(1 for s in states if s.region_id == r.id) + sum(1 for u in uts if u.region_id == r.id)
        reg_summaries.append(
            RegionSummarySchema(
                slug=r.slug,
                name=r.name,
                description=r.description,
                division_count=div_count,
            )
        )

    return TourismSummaryResponse(
        states_count=len(states),
        union_territories_count=len(uts),
        total_divisions=len(states) + len(uts),
        total_curated_destinations=total_dests,
        regions=reg_summaries,
        categories=[c.name for c in cats],
        maps_live=settings.is_maps_live,
    )


def _build_token_filter(tokens: List[str]):
    """Match when every search token matches at least one destination field (case-insensitive partial match)."""
    clauses = []
    for tok in tokens:
        like = f"%{tok}%"
        clauses.append(
            or_(
                TourismDestination.name.ilike(like),
                TourismDestination.division_name.ilike(like),
                TourismDestination.district.ilike(like),
                TourismDestination.category.ilike(like),
                TourismDestination.description.ilike(like),
                TourismDestination.region_name.ilike(like),
            )
        )
    return and_(*clauses)


@router.get("/divisions", response_model=List[DivisionSummarySchema])
def list_divisions(
    division_type: Optional[str] = Query(default="all", pattern="^(all|state|union_territory)$"),
    region: Optional[str] = Query(default=None),
    q: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
):
    counts_rows = db.query(TourismDestination.division_slug).all()
    count_map: Dict[str, int] = {}
    for (d_slug,) in counts_rows:
        count_map[d_slug] = count_map.get(d_slug, 0) + 1

    results: List[DivisionSummarySchema] = []

    if division_type in ("all", "state"):
        states = db.query(IndianState).options(joinedload(IndianState.region)).order_by(IndianState.name).all()
        for s in states:
            results.append(_build_division_summary(s, "state", count_map.get(s.slug, 0)))

    if division_type in ("all", "union_territory"):
        uts = db.query(UnionTerritory).options(joinedload(UnionTerritory.region)).order_by(UnionTerritory.name).all()
        for u in uts:
            results.append(_build_division_summary(u, "union_territory", count_map.get(u.slug, 0)))

    if region and region.lower() != "all":
        reg_l = region.strip().lower()
        results = [d for d in results if d.region_name.lower() == reg_l or reg_l in d.region_name.lower()]

    if q and q.strip():
        tokens = [t.lower() for t in q.strip().split() if t.strip()]
        dest_matched_slugs = {
            row[0]
            for row in db.query(TourismDestination.division_slug)
            .filter(_build_token_filter(tokens))
            .distinct()
            .all()
        }

        def div_matches(d: DivisionSummarySchema) -> bool:
            if d.slug in dest_matched_slugs:
                return True
            haystack = " ".join([
                d.name,
                d.capital,
                d.intro,
                d.region_name,
                " ".join(d.popular_attractions or []),
            ]).lower()
            return all(tok in haystack for tok in tokens)

        results = [d for d in results if div_matches(d)]

    results.sort(key=lambda d: d.name)
    return results


@router.get("/divisions/{slug}", response_model=DivisionDetailSchema)
def get_division_detail(
    slug: str,
    category: Optional[str] = Query(default=None),
    q: Optional[str] = Query(default=None),
    current_user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    div_obj: Any = (
        db.query(IndianState)
        .options(joinedload(IndianState.region))
        .filter(IndianState.slug == slug)
        .first()
    )
    div_type = "state"
    if not div_obj:
        div_obj = (
            db.query(UnionTerritory)
            .options(joinedload(UnionTerritory.region))
            .filter(UnionTerritory.slug == slug)
            .first()
        )
        div_type = "union_territory"

    if not div_obj:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="State or Union Territory not found.")

    dest_query = (
        db.query(TourismDestination)
        .options(joinedload(TourismDestination.photos))
        .filter(TourismDestination.division_slug == slug)
    )
    if category and category.lower() != "all":
        cat_l = category.strip().lower()
        if cat_l == "family destinations":
            dest_query = dest_query.filter(TourismDestination.is_family_friendly.is_(True))
        elif cat_l == "adventure":
            dest_query = dest_query.filter(
                or_(TourismDestination.is_adventure.is_(True), TourismDestination.category.ilike(cat_l))
            )
        else:
            dest_query = dest_query.filter(TourismDestination.category.ilike(cat_l))

    if q and q.strip():
        tokens = [t for t in q.strip().split() if t]
        dest_query = dest_query.filter(_build_token_filter(tokens))

    dests = dest_query.order_by(TourismDestination.id).all()
    total_in_div = db.query(TourismDestination).filter(TourismDestination.division_slug == slug).count()
    fav_ids = _get_user_fav_ids(current_user, db)

    return DivisionDetailSchema(
        id=div_obj.id,
        slug=div_obj.slug,
        name=div_obj.name,
        division_type=div_type,
        region_name=div_obj.region.name if div_obj.region else "NORTH INDIA",
        capital=div_obj.capital,
        intro=div_obj.intro,
        highlights=list(div_obj.highlights or []),
        major_cities=list(div_obj.major_cities or []),
        popular_attractions=list(div_obj.popular_attractions or []),
        languages=list(div_obj.languages or []),
        best_season=div_obj.best_season,
        tourism_website=div_obj.tourism_website,
        hero_image=div_obj.hero_image,
        latitude=div_obj.latitude,
        longitude=div_obj.longitude,
        destination_count=total_in_div,
        destinations=[_to_dest_schema(d, fav_ids) for d in dests],
    )


@router.get("/divisions/{slug}/discover-live", response_model=LiveDiscoveryResponse)
async def discover_live_places_in_division(
    slug: str,
    filter_type: str = Query(default="Attractions", alias="filter"),
    db: Session = Depends(get_db),
):
    """
    Discover additional places in a State or Union Territory using Google Places API (New)
    with 15-minute TTL caching, clearly tagged separately from curated seed data.
    """
    div_obj: Any = db.query(IndianState).filter(IndianState.slug == slug).first()
    if not div_obj:
        div_obj = db.query(UnionTerritory).filter(UnionTerritory.slug == slug).first()
    if not div_obj:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="State or Union Territory not found.")

    settings = get_settings()
    cache_key = (slug, filter_type.lower().strip())
    now = time.time()
    if cache_key in _LIVE_DISCOVERY_CACHE:
        ts, cached_results, cached_source = _LIVE_DISCOVERY_CACHE[cache_key]
        if now - ts < _CACHE_TTL_SECONDS:
            return LiveDiscoveryResponse(
                division_slug=slug,
                division_name=div_obj.name,
                filter_type=filter_type,
                mode="live" if cached_source == "live_google_maps" else "demo",
                data_source=cached_source,
                cached=True,
                results=cached_results,
                disclaimer=(
                    "Live Google Places API (New) results (cached 15 min) — separate from curated seed entries."
                    if cached_source == "live_google_maps"
                    else "Demo discovery results — configure GOOGLE_MAPS_SERVER_API_KEY for live Google Places."
                ),
            )

    provider = get_maps_provider()
    cat_hint_map = {
        "attractions": "attraction",
        "hotels": "hotel",
        "restaurants": "restaurant",
        "beaches": "attraction",
        "temples": "attraction",
        "waterfalls": "attraction",
        "historical sites": "attraction",
        "wildlife destinations": "attraction",
    }
    cat_hint = cat_hint_map.get(filter_type.lower().strip(), "attraction")
    query = f"{filter_type} in {div_obj.name}, India"

    try:
        places = await provider.search_places(query=query, category=cat_hint, limit=9)
    except httpx.HTTPStatusError as exc:
        logger.error("Live discovery failed for %s: %s", slug, exc.response.text[:250])
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Google Places API error during live state discovery.",
        )

    serialized = [p.model_dump() for p in places]
    source_label = "live_google_maps" if settings.is_maps_live else "demo"
    _LIVE_DISCOVERY_CACHE[cache_key] = (now, serialized, source_label)

    return LiveDiscoveryResponse(
        division_slug=slug,
        division_name=div_obj.name,
        filter_type=filter_type,
        mode="live" if settings.is_maps_live else "demo",
        data_source=source_label,
        cached=False,
        results=serialized,
        disclaimer=(
            "Live Google Places API (New) discovery results — separate from curated seed entries."
            if settings.is_maps_live
            else "Demo discovery results — configure GOOGLE_MAPS_SERVER_API_KEY for live Google Places."
        ),
    )


@router.get("/destinations", response_model=PaginatedDestinationsResponse)
def search_destinations(
    q: Optional[str] = Query(default=None),
    division_slug: Optional[str] = Query(default=None),
    region: Optional[str] = Query(default=None),
    category: Optional[str] = Query(default=None),
    family_friendly: Optional[bool] = Query(default=None),
    adventure: Optional[bool] = Query(default=None),
    budget_tier: Optional[str] = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=24, ge=1, le=60),
    current_user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    query = db.query(TourismDestination).options(joinedload(TourismDestination.photos))

    if division_slug and division_slug != "all":
        query = query.filter(TourismDestination.division_slug == division_slug)
    if region and region.lower() != "all":
        query = query.filter(TourismDestination.region_name.ilike(f"%{region.strip()}%"))
    if category and category.lower() != "all":
        cat_l = category.strip().lower()
        if cat_l == "family destinations":
            query = query.filter(TourismDestination.is_family_friendly.is_(True))
        elif cat_l == "adventure":
            query = query.filter(
                or_(TourismDestination.is_adventure.is_(True), TourismDestination.category.ilike(cat_l))
            )
        else:
            query = query.filter(TourismDestination.category.ilike(cat_l))
    if family_friendly is True:
        query = query.filter(TourismDestination.is_family_friendly.is_(True))
    if adventure is True:
        query = query.filter(TourismDestination.is_adventure.is_(True))
    if budget_tier and budget_tier.lower() != "all":
        query = query.filter(TourismDestination.budget_tier == budget_tier.lower())
    if q and q.strip():
        tokens = [t for t in q.strip().split() if t]
        query = query.filter(_build_token_filter(tokens))

    total = query.count()
    matching_division_slugs = [
        row[0] for row in query.with_entities(TourismDestination.division_slug).distinct().all()
    ]
    total_pages = max(1, math.ceil(total / page_size))
    offset = (page - 1) * page_size
    items = query.order_by(TourismDestination.division_name, TourismDestination.name).offset(offset).limit(page_size).all()
    fav_ids = _get_user_fav_ids(current_user, db)

    return PaginatedDestinationsResponse(
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
        matching_division_slugs=matching_division_slugs,
        items=[_to_dest_schema(d, fav_ids) for d in items],
    )


@router.get("/destinations/{slug}", response_model=DestinationDetailResponse)
async def get_destination_detail(
    slug: str,
    current_user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    dest = (
        db.query(TourismDestination)
        .options(joinedload(TourismDestination.photos))
        .filter(TourismDestination.slug == slug)
        .first()
    )
    if not dest:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Destination not found.")

    div_obj: Any = (
        db.query(IndianState)
        .options(joinedload(IndianState.region))
        .filter(IndianState.slug == dest.division_slug)
        .first()
    )
    div_type = "state"
    if not div_obj:
        div_obj = (
            db.query(UnionTerritory)
            .options(joinedload(UnionTerritory.region))
            .filter(UnionTerritory.slug == dest.division_slug)
            .first()
        )
        div_type = "union_territory"

    div_count = db.query(TourismDestination).filter(TourismDestination.division_slug == dest.division_slug).count()
    fav_ids = _get_user_fav_ids(current_user, db)

    # Optionally enrich with live Google Places verification if server key is configured
    settings = get_settings()
    live_match = None
    if settings.is_maps_live:
        try:
            provider = get_maps_provider()
            found = await provider.search_places(query=f"{dest.name}, {dest.division_name}, India", limit=1)
            if found:
                live_match = found[0].model_dump()
        except Exception as exc:
            logger.debug("Optional live Places enrichment skipped for %s: %s", slug, exc)

    return DestinationDetailResponse(
        destination=_to_dest_schema(dest, fav_ids),
        division=_build_division_summary(div_obj, div_type, div_count),
        live_verification=live_match,
        disclaimer=(
            "Curated tourism record enriched with verified live Google Places metadata."
            if live_match
            else "Curated tourism seed record (no fabricated ratings or live opening hours)."
        ),
    )


@router.get("/favorites", response_model=List[TourismDestinationSchema])
def list_tourism_favorites(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    favs = (
        db.query(DestinationFavorite)
        .options(joinedload(DestinationFavorite.destination).joinedload(TourismDestination.photos))
        .filter(DestinationFavorite.user_id == current_user.id)
        .order_by(DestinationFavorite.created_at.desc())
        .all()
    )
    fav_ids = {f.destination_id for f in favs}
    return [_to_dest_schema(f.destination, fav_ids) for f in favs if f.destination]


@router.post("/favorites/{destination_id}", response_model=FavoriteToggleResponse, status_code=status.HTTP_201_CREATED)
def add_tourism_favorite(
    destination_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    dest = db.query(TourismDestination).filter(TourismDestination.id == destination_id).first()
    if not dest:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Destination not found.")

    existing = (
        db.query(DestinationFavorite)
        .filter(
            DestinationFavorite.user_id == current_user.id,
            DestinationFavorite.destination_id == destination_id,
        )
        .first()
    )
    if existing:
        return FavoriteToggleResponse(destination_id=destination_id, is_favorite=True, created_at=existing.created_at)

    fav = DestinationFavorite(user_id=current_user.id, destination_id=destination_id)
    db.add(fav)
    db.commit()
    db.refresh(fav)
    return FavoriteToggleResponse(destination_id=destination_id, is_favorite=True, created_at=fav.created_at)


@router.delete("/favorites/{destination_id}", response_model=FavoriteToggleResponse)
def remove_tourism_favorite(
    destination_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    fav = (
        db.query(DestinationFavorite)
        .filter(
            DestinationFavorite.user_id == current_user.id,
            DestinationFavorite.destination_id == destination_id,
        )
        .first()
    )
    if fav:
        db.delete(fav)
        db.commit()
    return FavoriteToggleResponse(destination_id=destination_id, is_favorite=False)
