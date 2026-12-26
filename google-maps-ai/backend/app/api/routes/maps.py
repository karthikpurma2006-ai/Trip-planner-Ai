import logging
from typing import List, Optional
import httpx
from fastapi import APIRouter, HTTPException, Query, status

from app.core.config import get_settings
from app.schemas.maps import MapsConfigResponse, RouteRequest, RouteResponse
from app.services.maps_provider import get_maps_provider
from app.services.mcp_maps_adapter import GoogleMapsMCPAdapter

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/maps", tags=["Maps & Routes"])


@router.get("/config", response_model=MapsConfigResponse)
def get_maps_config():
    """
    Return safe Maps & AI configuration readiness status.
    Never returns raw API keys to the client.
    """
    settings = get_settings()
    mcp_status = GoogleMapsMCPAdapter().status()
    missing = []
    if not settings.has_maps_credentials:
        missing.append("GOOGLE_MAPS_SERVER_API_KEY (for Places API New & Routes API)")
    if not settings.has_gemini_credentials:
        missing.append("GEMINI_API_KEY (for live Google ADK + Gemini travel agent)")

    if settings.is_maps_live and settings.is_ai_live:
        msg = "Live Google Maps Platform (Places API New + Routes API) and Gemini ADK are active."
    elif settings.is_maps_live:
        msg = "Live Google Maps APIs active; Gemini key not set so AI uses Demo Orchestrator."
    else:
        msg = (
            "Running in DEMO MODE because server credentials are not configured. "
            "Set GOOGLE_MAPS_SERVER_API_KEY and NEXT_PUBLIC_GOOGLE_MAPS_API_KEY for live Google Maps."
        )

    return MapsConfigResponse(
        app_mode=settings.APP_MODE,
        demo_mode=settings.is_demo_mode,
        maps_live=settings.is_maps_live,
        ai_live=settings.is_ai_live,
        server_key_configured=settings.has_maps_credentials,
        gemini_key_configured=settings.has_gemini_credentials,
        mcp_status=mcp_status,
        missing_configuration=missing,
        message=msg,
    )


@router.post("/routes", response_model=RouteResponse)
async def compute_routes(payload: RouteRequest):
    provider = get_maps_provider()
    try:
        return await provider.compute_route(
            origin=payload.origin,
            destination=payload.destination,
            waypoints=payload.waypoints,
            travel_mode=payload.travel_mode,
            compute_alternatives=payload.compute_alternatives,
            transit_preference=payload.transit_preference,
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))
    except httpx.HTTPStatusError as exc:
        logger.error("Google Routes API HTTP error: %s", exc.response.text[:300])
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Google Routes API rejected the request. Check API key permissions and Routes API enablement.",
        )
    except httpx.RequestError as exc:
        logger.error("Google Routes API network error: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_504_GATEWAY_TIMEOUT,
            detail="Timed out connecting to Google Routes API.",
        )


@router.get("/directions", response_model=RouteResponse)
async def get_directions(
    origin: str = Query(min_length=2),
    destination: str = Query(min_length=2),
    waypoints: Optional[str] = Query(default=None, description="Pipe-separated intermediate stops"),
    travel_mode: Optional[str] = Query(default="DRIVE"),
):
    provider = get_maps_provider()
    wp_list: List[str] = [w.strip() for w in (waypoints or "").split("|") if w.strip()]
    try:
        return await provider.compute_route(
            origin=origin,
            destination=destination,
            waypoints=wp_list,
            travel_mode=travel_mode or "DRIVE",
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))
    except httpx.HTTPStatusError as exc:
        logger.error("Google Directions/Routes API HTTP error: %s", exc.response.text[:300])
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Google Routes API error. Verify GOOGLE_MAPS_SERVER_API_KEY.",
        )
