from typing import List, Optional
from pydantic import BaseModel, ConfigDict, Field


class TravelPreferenceResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    preferred_travel_style: str
    preferred_budget: float
    favorite_activities: List[str]
    preferred_accommodation: str
    food_preferences: str
    preferred_travel_mode: str
    vehicle_mileage_km_per_l: float
    fuel_price_per_l: float


class TravelPreferenceUpdate(BaseModel):
    preferred_travel_style: Optional[str] = Field(default=None, max_length=80)
    preferred_budget: Optional[float] = Field(default=None, ge=500)
    favorite_activities: Optional[List[str]] = None
    preferred_accommodation: Optional[str] = Field(default=None, max_length=80)
    food_preferences: Optional[str] = Field(default=None, max_length=120)
    preferred_travel_mode: Optional[str] = Field(default=None, max_length=60)
    vehicle_mileage_km_per_l: Optional[float] = Field(default=None, ge=3.0, le=100.0)
    fuel_price_per_l: Optional[float] = Field(default=None, ge=20.0, le=500.0)
