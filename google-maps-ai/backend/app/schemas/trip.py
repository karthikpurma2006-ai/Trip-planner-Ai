from datetime import date, datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, ConfigDict, Field


class ItineraryItemBase(BaseModel):
    order_index: int = 0
    place_id: Optional[str] = None
    place_name: str = Field(min_length=1, max_length=200)
    category: str = Field(default="attraction", max_length=80)
    description: Optional[str] = None
    location_address: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    arrival_time: Optional[str] = None
    duration_minutes: Optional[int] = 60
    distance_from_prev_km: Optional[float] = None
    travel_minutes_from_prev: Optional[int] = None
    estimated_expense: Optional[float] = 0.0
    rating: Optional[float] = None
    image_url: Optional[str] = None
    google_maps_uri: Optional[str] = None
    is_verified: bool = False
    data_source: str = "demo"


class ItineraryItemCreate(ItineraryItemBase):
    pass


class ItineraryItemResponse(ItineraryItemBase):
    model_config = ConfigDict(from_attributes=True)
    id: int
    trip_day_id: int


class TripDayBase(BaseModel):
    day_number: int = Field(ge=1)
    title: str = Field(min_length=1, max_length=200)
    summary: Optional[str] = None
    date_label: Optional[str] = None
    items: List[ItineraryItemCreate] = Field(default_factory=list)


class TripDayResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    trip_id: int
    day_number: int
    title: str
    summary: Optional[str] = None
    date_label: Optional[str] = None
    items: List[ItineraryItemResponse] = Field(default_factory=list)


class TripCreateRequest(BaseModel):
    title: str = Field(min_length=2, max_length=200)
    origin: str = Field(min_length=2, max_length=150)
    destination: str = Field(min_length=2, max_length=150)
    origin_lat: Optional[float] = None
    origin_lng: Optional[float] = None
    destination_lat: Optional[float] = None
    destination_lng: Optional[float] = None
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    duration_days: int = Field(default=3, ge=1, le=30)
    travelers: int = Field(default=2, ge=1, le=50)
    total_budget: float = Field(default=10000.0, ge=0)
    estimated_cost: float = Field(default=0.0, ge=0)
    travel_mode: str = Field(default="Car", max_length=60)
    interests: List[str] = Field(default_factory=list)
    status: str = Field(default="planned", pattern="^(planned|upcoming|completed)$")
    data_source: str = Field(default="demo", max_length=40)
    route_summary: Dict[str, Any] = Field(default_factory=dict)
    budget_breakdown: Dict[str, Any] = Field(default_factory=dict)
    notes: Optional[str] = None
    days: List[TripDayBase] = Field(default_factory=list)


class TripUpdateRequest(BaseModel):
    title: Optional[str] = Field(default=None, min_length=2, max_length=200)
    origin: Optional[str] = None
    destination: Optional[str] = None
    origin_lat: Optional[float] = None
    origin_lng: Optional[float] = None
    destination_lat: Optional[float] = None
    destination_lng: Optional[float] = None
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    duration_days: Optional[int] = Field(default=None, ge=1, le=30)
    travelers: Optional[int] = Field(default=None, ge=1, le=50)
    total_budget: Optional[float] = Field(default=None, ge=0)
    estimated_cost: Optional[float] = Field(default=None, ge=0)
    travel_mode: Optional[str] = None
    interests: Optional[List[str]] = None
    status: Optional[str] = Field(default=None, pattern="^(planned|upcoming|completed)$")
    route_summary: Optional[Dict[str, Any]] = None
    budget_breakdown: Optional[Dict[str, Any]] = None
    notes: Optional[str] = None
    days: Optional[List[TripDayBase]] = None


class TripResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    title: str
    origin: str
    destination: str
    origin_lat: Optional[float] = None
    origin_lng: Optional[float] = None
    destination_lat: Optional[float] = None
    destination_lng: Optional[float] = None
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    duration_days: int
    travelers: int
    total_budget: float
    estimated_cost: float
    travel_mode: str
    interests: List[str]
    status: str
    data_source: str
    route_summary: Dict[str, Any]
    budget_breakdown: Dict[str, Any]
    notes: Optional[str] = None
    created_at: datetime
    updated_at: datetime
    days: List[TripDayResponse] = Field(default_factory=list)
