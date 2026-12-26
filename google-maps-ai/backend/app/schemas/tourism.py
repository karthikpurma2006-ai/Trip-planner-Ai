from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, ConfigDict, Field


class RegionSummarySchema(BaseModel):
    slug: str
    name: str
    description: Optional[str] = None
    division_count: int = 0


class DivisionSummarySchema(BaseModel):
    id: int
    slug: str
    name: str
    division_type: str  # state | union_territory
    region_name: str
    capital: str
    intro: str
    hero_image: str
    latitude: float
    longitude: float
    destination_count: int
    popular_attractions: List[str] = Field(default_factory=list)


class DestinationPhotoSchema(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    url: str
    caption: Optional[str] = None
    source: str
    order_index: int


class TourismDestinationSchema(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    slug: str
    name: str
    division_type: str
    division_slug: str
    division_name: str
    region_name: str
    district: str
    category: str
    tags: List[str] = Field(default_factory=list)
    description: str
    latitude: float
    longitude: float
    featured_image: str
    best_season: Optional[str] = None
    suggested_duration: Optional[str] = None
    permit_info: Optional[str] = None
    travel_tips: Optional[str] = None
    is_family_friendly: bool
    is_adventure: bool
    budget_tier: str
    data_source: str
    is_verified: bool
    is_favorite: bool = False
    photos: List[DestinationPhotoSchema] = Field(default_factory=list)


class DivisionDetailSchema(BaseModel):
    id: int
    slug: str
    name: str
    division_type: str
    region_name: str
    capital: str
    intro: str
    highlights: List[str] = Field(default_factory=list)
    major_cities: List[str] = Field(default_factory=list)
    popular_attractions: List[str] = Field(default_factory=list)
    languages: List[str] = Field(default_factory=list)
    best_season: str
    tourism_website: Optional[str] = None
    hero_image: str
    latitude: float
    longitude: float
    destination_count: int
    destinations: List[TourismDestinationSchema] = Field(default_factory=list)


class PaginatedDestinationsResponse(BaseModel):
    total: int
    page: int
    page_size: int
    total_pages: int
    matching_division_slugs: List[str] = Field(default_factory=list)
    items: List[TourismDestinationSchema]


class TourismSummaryResponse(BaseModel):
    states_count: int
    union_territories_count: int
    total_divisions: int
    total_curated_destinations: int
    regions: List[RegionSummarySchema]
    categories: List[str]
    maps_live: bool


class DestinationDetailResponse(BaseModel):
    destination: TourismDestinationSchema
    division: DivisionSummarySchema
    live_verification: Optional[dict] = None
    disclaimer: str


class LiveDiscoveryResponse(BaseModel):
    division_slug: str
    division_name: str
    filter_type: str
    mode: str
    data_source: str
    cached: bool = False
    results: List[dict]
    disclaimer: str


class FavoriteToggleResponse(BaseModel):
    destination_id: int
    is_favorite: bool
    created_at: Optional[datetime] = None
