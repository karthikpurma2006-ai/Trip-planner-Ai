import logging
import re
from typing import Dict
from sqlalchemy.orm import Session

from app.data.india_destinations_part1 import PART1_DESTINATIONS
from app.data.india_destinations_part2 import PART2_DESTINATIONS
from app.data.india_divisions_seed import (
    CATEGORIES,
    CATEGORY_IMAGES,
    REGIONS,
    STATES_DATA,
    UNION_TERRITORIES_DATA,
)
from app.database.session import Base, SessionLocal, engine
from app.models.tourism import (
    DestinationCategory,
    DestinationPhoto,
    IndianState,
    Region,
    TourismDestination,
    UnionTerritory,
)

logger = logging.getLogger(__name__)


def _slugify(text: str) -> str:
    s = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return s


def seed_india_tourism(db: Session) -> Dict[str, int]:
    """Idempotently seed all 6 regions, 14 categories, 28 states, 8 UTs, and curated destinations."""
    region_map: Dict[str, Region] = {}
    for r in REGIONS:
        obj = db.query(Region).filter(Region.slug == r["slug"]).first()
        if not obj:
            obj = Region(slug=r["slug"], name=r["name"], description=r["description"])
            db.add(obj)
            db.flush()
        region_map[r["name"]] = obj

    cat_map: Dict[str, DestinationCategory] = {}
    for c in CATEGORIES:
        obj = db.query(DestinationCategory).filter(DestinationCategory.slug == c["slug"]).first()
        if not obj:
            obj = DestinationCategory(slug=c["slug"], name=c["name"])
            db.add(obj)
            db.flush()
        cat_map[c["name"]] = obj

    state_map: Dict[str, IndianState] = {}
    for s in STATES_DATA:
        obj = db.query(IndianState).filter(IndianState.slug == s["slug"]).first()
        if not obj:
            obj = IndianState(
                region_id=region_map[s["region"]].id,
                slug=s["slug"],
                name=s["name"],
                capital=s["capital"],
                intro=s["intro"],
                highlights=s["highlights"],
                major_cities=s["major_cities"],
                popular_attractions=s["popular_attractions"],
                languages=s["languages"],
                best_season=s["best_season"],
                tourism_website=s["tourism_website"],
                hero_image=s["hero_image"],
                latitude=s["latitude"],
                longitude=s["longitude"],
            )
            db.add(obj)
            db.flush()
        state_map[s["slug"]] = obj

    ut_map: Dict[str, UnionTerritory] = {}
    for u in UNION_TERRITORIES_DATA:
        obj = db.query(UnionTerritory).filter(UnionTerritory.slug == u["slug"]).first()
        if not obj:
            obj = UnionTerritory(
                region_id=region_map[u["region"]].id,
                slug=u["slug"],
                name=u["name"],
                capital=u["capital"],
                intro=u["intro"],
                highlights=u["highlights"],
                major_cities=u["major_cities"],
                popular_attractions=u["popular_attractions"],
                languages=u["languages"],
                best_season=u["best_season"],
                tourism_website=u["tourism_website"],
                hero_image=u["hero_image"],
                latitude=u["latitude"],
                longitude=u["longitude"],
            )
            db.add(obj)
            db.flush()
        ut_map[u["slug"]] = obj

    all_dests = {**PART1_DESTINATIONS, **PART2_DESTINATIONS}
    inserted_dests = 0

    existing_slugs = {row[0] for row in db.query(TourismDestination.slug).all()}

    for div_slug, items in all_dests.items():
        is_state = div_slug in state_map
        div_obj = state_map[div_slug] if is_state else ut_map[div_slug]
        div_type = "state" if is_state else "union_territory"
        region_name = div_obj.region.name if div_obj.region else "NORTH INDIA"

        for idx, row in enumerate(items):
            (
                name,
                district,
                category,
                lat,
                lng,
                description,
                best_season,
                duration,
                family_friendly,
                adventure,
                budget_tier,
                permit_info,
            ) = row

            dest_slug = f"{div_slug}-{_slugify(name)}"
            if dest_slug in existing_slugs:
                continue
            existing_slugs.add(dest_slug)

            cat_obj = cat_map.get(category)
            gallery = CATEGORY_IMAGES.get(category, CATEGORY_IMAGES["Nature"])
            featured_img = gallery[idx % len(gallery)]

            tags = [category]
            if family_friendly:
                tags.append("Family destinations")
            if adventure:
                tags.append("Adventure")

            tips = (
                f"Carry valid photo ID. Best experienced during {best_season}."
                + (f" Note: {permit_info}" if permit_info else "")
            )

            dest = TourismDestination(
                slug=dest_slug,
                name=name,
                division_type=div_type,
                state_id=div_obj.id if is_state else None,
                ut_id=div_obj.id if not is_state else None,
                division_slug=div_slug,
                division_name=div_obj.name,
                region_name=region_name,
                district=district,
                category_id=cat_obj.id if cat_obj else None,
                category=category,
                tags=tags,
                description=description,
                latitude=lat,
                longitude=lng,
                featured_image=featured_img,
                best_season=best_season,
                suggested_duration=duration,
                permit_info=permit_info,
                travel_tips=tips,
                is_family_friendly=family_friendly,
                is_adventure=adventure,
                budget_tier=budget_tier,
                data_source="curated_seed",
                is_verified=False,
            )
            db.add(dest)
            db.flush()
            inserted_dests += 1

            for p_idx, photo_url in enumerate(gallery):
                db.add(
                    DestinationPhoto(
                        destination_id=dest.id,
                        url=photo_url,
                        caption=f"{name} ({div_obj.name}) — Curated Sample Photo",
                        source="curated_seed",
                        order_index=p_idx,
                    )
                )

    db.commit()
    return {
        "states": len(state_map),
        "union_territories": len(ut_map),
        "destinations_inserted": inserted_dests,
        "total_destinations": db.query(TourismDestination).count(),
    }


def seed_india_tourism_if_empty() -> None:
    db = SessionLocal()
    try:
        state_count = db.query(IndianState).count()
        ut_count = db.query(UnionTerritory).count()
        if state_count < 28 or ut_count < 8:
            summary = seed_india_tourism(db)
            logger.info("Seeded India Tourism Explorer: %s", summary)
    finally:
        db.close()


if __name__ == "__main__":
    Base.metadata.create_all(bind=engine)
    session = SessionLocal()
    try:
        result = seed_india_tourism(session)
        print("Seed completed:", result)
    finally:
        session.close()
