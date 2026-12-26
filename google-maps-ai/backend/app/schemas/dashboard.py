from typing import Any, Dict, List
from pydantic import BaseModel


class DashboardStatsResponse(BaseModel):
    total_trips: int
    upcoming_trips: int
    completed_trips: int
    planned_trips: int
    saved_places_count: int
    conversations_count: int
    total_estimated_spend: float
    total_distance_km: float
    top_destinations: List[Dict[str, Any]]
    status_breakdown: List[Dict[str, Any]]
    recent_trips: List[Dict[str, Any]]
    app_mode: str
