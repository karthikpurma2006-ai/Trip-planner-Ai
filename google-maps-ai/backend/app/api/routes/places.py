import logging
from typing import List, Optional
import httpx
from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import get_current_user
from app.database.session import get_db
from app.models.models import SavedPlace, User
from app.schemas.places import (
    ExploreDestinationSchema,
    PlaceAutocompleteResponse,
    PlaceItemSchema,
    PlaceSearchResponse,
    SavedPlaceCreateRequest,
    SavedPlaceResponse,
)
from app.services.explore_service import list_explore_destinations
from app.services.maps_provider import LiveGoogleMapsProvider, get_maps_provider

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/places", tags=["Places"])


@router.get("/explore", response_model=List[ExploreDestinationSchema])
def get_explore_destinations(
    filter_tag: Optional[str] = Query(default=None, alias="filter"),
    q: Optional[str] = Query(default=None),
):
    return list_explore_destinations(filter_tag=filter_tag, query=q)


@router.get("/search", response_model=PlaceSearchResponse)
async def search_places(
    query: str = Query(min_length=1, max_length=200),
    category: Optional[str] = Query(default=None),
    limit: int = Query(default=10, ge=1, le=20),
):
    settings = get_settings()
    provider = get_maps_provider()
    try:
        results = await provider.search_places(query=query, category=category, limit=limit)
    except httpx.HTTPStatusError as exc:
        logger.error("Places API search error: %s", exc.response.text[:300])
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Google Places API (New) request failed. Verify GOOGLE_MAPS_SERVER_API_KEY and Places API (New) enablement.",
        )
    except httpx.RequestError:
        raise HTTPException(status_code=status.HTTP_504_GATEWAY_TIMEOUT, detail="Places API request timed out.")

    mode = "live" if settings.is_maps_live else "demo"
    return PlaceSearchResponse(
        query=query,
        mode=mode,
        data_source="live_google_maps" if settings.is_maps_live else "demo",
        results=results,
        warning=None if settings.is_maps_live else "DEMO MODE: Showing sample places. Configure GOOGLE_MAPS_SERVER_API_KEY for live Google Places.",
    )


@router.get("/nearby", response_model=PlaceSearchResponse)
async def nearby_places(
    latitude: float = Query(ge=-90.0, le=90.0),
    longitude: float = Query(ge=-180.0, le=180.0),
    radius_meters: int = Query(default=15000, ge=500, le=50000),
    category: Optional[str] = Query(default=None),
    limit: int = Query(default=10, ge=1, le=20),
):
    settings = get_settings()
    provider = get_maps_provider()
    try:
        results = await provider.nearby_search(
            latitude=latitude,
            longitude=longitude,
            radius_meters=radius_meters,
            category=category,
            limit=limit,
        )
    except httpx.HTTPStatusError as exc:
        logger.error("Places API nearbySearch error: %s", exc.response.text[:300])
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Google Places Nearby Search failed.",
        )
    except httpx.RequestError:
        raise HTTPException(status_code=status.HTTP_504_GATEWAY_TIMEOUT, detail="Places Nearby Search timed out.")

    mode = "live" if settings.is_maps_live else "demo"
    return PlaceSearchResponse(
        query=f"{latitude},{longitude}",
        mode=mode,
        data_source="live_google_maps" if settings.is_maps_live else "demo",
        results=results,
        warning=None if settings.is_maps_live else "DEMO MODE: Nearby places sampled from demo dataset.",
    )


@router.get("/autocomplete", response_model=PlaceAutocompleteResponse)
async def autocomplete_places(
    input_text: str = Query(min_length=1, max_length=200, alias="input"),
    latitude: Optional[float] = Query(default=None, ge=-90.0, le=90.0),
    longitude: Optional[float] = Query(default=None, ge=-180.0, le=180.0),
):
    settings = get_settings()
    provider = get_maps_provider()
    try:
        predictions = await provider.autocomplete(input_text=input_text, latitude=latitude, longitude=longitude)
    except httpx.HTTPStatusError as exc:
        logger.error("Places Autocomplete error: %s", exc.response.text[:300])
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Google Places Autocomplete failed.",
        )
    except httpx.RequestError:
        raise HTTPException(status_code=status.HTTP_504_GATEWAY_TIMEOUT, detail="Places Autocomplete timed out.")

    mode = "live" if settings.is_maps_live else "demo"
    return PlaceAutocompleteResponse(
        input=input_text,
        mode=mode,
        predictions=predictions,
        warning=None if settings.is_maps_live else "DEMO MODE: Sample destination suggestions.",
    )


@router.get("/details", response_model=PlaceItemSchema)
async def get_place_details(place_id: str = Query(min_length=1)):
    provider = get_maps_provider()
    try:
        place = await provider.get_place_details(place_id)
    except httpx.HTTPStatusError as exc:
        logger.error("Place Details API error: %s", exc.response.text[:300])
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail="Google Place Details request failed.")
    if not place:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Place not found.")
    return place


@router.get("/photo")
async def proxy_place_photo(
    name: str = Query(min_length=5, description="Places API (New) photo resource name"),
    max_width: int = Query(default=800, ge=200, le=1600),
):
    """Server-side photo proxy for Places API (New) so GOOGLE_MAPS_SERVER_API_KEY is never exposed to clients."""
    provider = get_maps_provider()
    if not isinstance(provider, LiveGoogleMapsProvider) or not name.startswith("places/"):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Live photo unavailable.")
    try:
        content, content_type = await provider.fetch_photo_bytes(name, max_width=max_width)
        return Response(content=content, media_type=content_type)
    except httpx.HTTPStatusError:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Place photo could not be fetched.")


@router.post("/favorites", response_model=SavedPlaceResponse, status_code=status.HTTP_201_CREATED)
def add_favorite_place(
    payload: SavedPlaceCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    existing = None
    if payload.external_place_id:
        existing = (
            db.query(SavedPlace)
            .filter(
                SavedPlace.user_id == current_user.id,
                SavedPlace.external_place_id == payload.external_place_id,
            )
            .first()
        )
    if existing:
        return existing

    place = SavedPlace(
        user_id=current_user.id,
        external_place_id=payload.external_place_id,
        name=payload.name,
        category=payload.category,
        address=payload.address,
        city=payload.city,
        state=payload.state,
        description=payload.description,
        latitude=payload.latitude,
        longitude=payload.longitude,
        rating=payload.rating,
        image_url=payload.image_url,
        data_source=payload.data_source,
        notes=payload.notes,
    )
    db.add(place)
    db.commit()
    db.refresh(place)
    return place


@router.get("/favorites", response_model=List[SavedPlaceResponse])
def list_favorite_places(
    category: Optional[str] = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = db.query(SavedPlace).filter(SavedPlace.user_id == current_user.id)
    if category and category != "all":
        q = q.filter(SavedPlace.category == category)
    return q.order_by(SavedPlace.created_at.desc()).all()


@router.delete("/favorites/{place_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_favorite_place(
    place_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    place = db.query(SavedPlace).filter(SavedPlace.id == place_id).first()
    if not place:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Saved place not found.")
    if place.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied.")
    db.delete(place)
    db.commit()
