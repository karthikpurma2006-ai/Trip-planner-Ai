from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, ConfigDict, Field


class PlaceItemSchema(BaseModel):
    place_id: str
    name: str
    category: str
    address: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    description: Optional[str] = None
    latitude: float
    longitude: float
    rating: Optional[float] = None
    user_ratings_total: Optional[int] = None
    price_level: Optional[str] = None
    estimated_visit_minutes: Optional[int] = 60
    estimated_cost: Optional[float] = 0.0
    opening_hours: Optional[str] = None
    image_url: Optional[str] = None
    google_maps_uri: Optional[str] = None
    tags: List[str] = Field(default_factory=list)
    is_verified: bool = False
    data_source: str = "demo"


class PlaceSearchResponse(BaseModel):
    query: str
    mode: str
    data_source: str
    results: List[PlaceItemSchema]
    warning: Optional[str] = None


class PlaceAutocompletePrediction(BaseModel):
    place_id: str
    text: str
    main_text: str
    secondary_text: Optional[str] = None
    types: List[str] = Field(default_factory=list)
    data_source: str = "demo"


class PlaceAutocompleteResponse(BaseModel):
    input: str
    mode: str
    predictions: List[PlaceAutocompletePrediction]
    warning: Optional[str] = None


class SavedPlaceCreateRequest(BaseModel):
    external_place_id: Optional[str] = None
    name: str = Field(min_length=1, max_length=200)
    category: str = Field(default="destination", max_length=80)
    address: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    description: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    rating: Optional[float] = None
    image_url: Optional[str] = None
    data_source: str = "demo"
    notes: Optional[str] = None


class SavedPlaceResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    user_id: int
    external_place_id: Optional[str] = None
    name: str
    category: str
    address: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    description: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    rating: Optional[float] = None
    image_url: Optional[str] = None
    data_source: str
    notes: Optional[str] = None
    created_at: datetime


class ExploreDestinationSchema(BaseModel):
    slug: str
    name: str
    state: str
    short_description: str
    image_url: str
    latitude: float
    longitude: float
    ideal_days: int
    estimated_budget_from_bengaluru: float
    popular_attractions: List[str]
    suitable_interests: List[str]
    filters: List[str]
    best_season: str
    content_type: str = "editorial_sample"
