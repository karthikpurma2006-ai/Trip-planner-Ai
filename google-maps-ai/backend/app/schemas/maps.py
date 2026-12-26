from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class RouteRequest(BaseModel):
    origin: str = Field(min_length=2, max_length=250)
    destination: str = Field(min_length=2, max_length=250)
    waypoints: List[str] = Field(default_factory=list)
    travel_mode: str = Field(
        default="DRIVE",
        pattern="^(DRIVE|TWO_WHEELER|BICYCLE|WALK|TRANSIT|FLIGHT)$",
    )
    transit_preference: Optional[str] = Field(default=None, pattern="^(TRAIN|BUS)?$")
    compute_alternatives: bool = True


class RouteLeg(BaseModel):
    start_address: str
    end_address: str
    distance_km: float
    duration_minutes: int


class CoordinatePoint(BaseModel):
    lat: float
    lng: float


class AlternativeRoute(BaseModel):
    label: str
    distance_km: float
    duration_minutes: int
    duration_text: str
    encoded_polyline: Optional[str] = None
    polyline_points: List[CoordinatePoint] = Field(default_factory=list)


class RouteResponse(BaseModel):
    origin: str
    destination: str
    origin_coords: CoordinatePoint
    destination_coords: CoordinatePoint
    distance_km: float
    duration_minutes: int
    duration_text: str
    polyline_points: List[CoordinatePoint] = Field(default_factory=list)
    encoded_polyline: Optional[str] = None
    legs: List[RouteLeg] = Field(default_factory=list)
    alternative_routes: List[AlternativeRoute] = Field(default_factory=list)
    warnings: List[str] = Field(default_factory=list)
    mode: str = "demo"
    data_source: str = "demo"
    is_traffic_estimate: bool = True
    raw_metadata: Dict[str, Any] = Field(default_factory=dict)


class MapsConfigResponse(BaseModel):
    app_mode: str
    demo_mode: bool
    maps_live: bool
    ai_live: bool
    server_key_configured: bool
    gemini_key_configured: bool
    mcp_status: Dict[str, Any]
    missing_configuration: List[str] = Field(default_factory=list)
    message: str
