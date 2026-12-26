from datetime import datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, ConfigDict, Field, field_validator


class BudgetAssumptions(BaseModel):
    vehicle_mileage_km_per_l: float = Field(default=15.0, ge=3.0, le=100.0)
    fuel_price_per_l: float = Field(default=102.0, ge=20.0, le=500.0)
    accommodation_tier: str = Field(default="mid", pattern="^(budget|mid|luxury)$")
    food_tier: str = Field(default="mid", pattern="^(budget|mid|luxury)$")


class BudgetBreakdown(BaseModel):
    fuel: float = 0.0
    accommodation: float = 0.0
    food: float = 0.0
    activities: float = 0.0
    parking: float = 0.0
    tolls: float = 0.0
    miscellaneous: float = 0.0
    total_estimated: float = 0.0
    per_person: float = 0.0
    daily_average: float = 0.0
    user_budget: float = 0.0
    budget_remaining: float = 0.0
    exceeds_budget: bool = False
    is_estimate: bool = True
    assumptions: Dict[str, Any] = Field(default_factory=dict)


class CoordinateInput(BaseModel):
    lat: float
    lng: float


class TravelDetailsFormPayload(BaseModel):
    origin: str = Field(min_length=2, max_length=200)
    destination: str = Field(min_length=2, max_length=200)
    origin_coordinates: Optional[CoordinateInput] = None
    destination_coordinates: Optional[CoordinateInput] = None
    transport_mode: str = Field(
        default="CAR",
        pattern="^(CAR|MOTORCYCLE|TRAIN|BUS|FLIGHT|BICYCLE|WALK|OTHER)$",
    )
    custom_transport: Optional[str] = Field(default=None, max_length=100)
    travel_group: str = Field(
        default="COUPLE",
        pattern="^(SOLO|COUPLE|FAMILY|FRIENDS|GROUP)$",
    )
    traveller_count: Optional[int] = Field(default=None, ge=1, le=50)
    departure_date: Optional[str] = None
    return_date: Optional[str] = None
    flexible_dates: bool = False
    trip_duration: int = Field(default=3, ge=1, le=30)
    budget: Optional[float] = Field(default=None, ge=500)
    budget_type: str = Field(default="TOTAL", pattern="^(TOTAL|PER_PERSON)$")
    budget_tier: Optional[str] = Field(default=None, pattern="^(BUDGET|MODERATE|PREMIUM|LUXURY)?$")
    interests: List[str] = Field(default_factory=list)
    preferences: List[str] = Field(default_factory=list)
    conversation_id: Optional[int] = None
    session_id: Optional[str] = None
    assumptions: Optional[BudgetAssumptions] = None

    @field_validator("origin", "destination")
    @classmethod
    def must_not_be_blank(cls, v: str) -> str:
        cleaned = v.strip()
        if len(cleaned) < 2:
            raise ValueError("Location cannot be empty.")
        return cleaned


class StructuredTripRequest(BaseModel):
    origin: str = "Bengaluru"
    destination: str
    duration_days: int = Field(default=3, ge=1, le=14)
    travelers: int = Field(default=2, ge=1, le=30)
    budget: float = Field(default=10000.0, ge=500)
    travel_dates: Optional[str] = None
    travel_mode: str = "Car"
    interests: List[str] = Field(default_factory=list)
    accommodation_preference: Optional[str] = None
    food_preference: Optional[str] = None
    assumptions: Optional[BudgetAssumptions] = None


class ChatHistoryMessage(BaseModel):
    role: str = Field(pattern="^(user|assistant)$")
    content: str = Field(min_length=1, max_length=3000)


class AIChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=3000)
    conversation_id: Optional[int] = None
    session_id: Optional[str] = None
    history: Optional[List[ChatHistoryMessage]] = None
    trip_context: Optional[Dict[str, Any]] = None
    current_plan: Optional[Dict[str, Any]] = None
    assumptions: Optional[BudgetAssumptions] = None

    @field_validator("message")
    @classmethod
    def message_must_not_be_blank(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Message cannot be empty.")
        return cleaned


class GenerateItineraryRequest(BaseModel):
    prompt: Optional[str] = None
    structured: Optional[StructuredTripRequest] = None
    conversation_id: Optional[int] = None
    assumptions: Optional[BudgetAssumptions] = None


class RefineItineraryRequest(BaseModel):
    instruction: str = Field(min_length=1, max_length=2000)
    current_plan: Dict[str, Any]
    conversation_id: Optional[int] = None
    day_number: Optional[int] = None
    assumptions: Optional[BudgetAssumptions] = None


class AgentWorkflowStep(BaseModel):
    step: int
    agent: str
    status: str
    summary: str


class AIChatResponse(BaseModel):
    conversation_id: Optional[int] = None
    session_id: Optional[str] = None
    reply: str
    needs_clarification: bool = False
    missing_fields: List[str] = Field(default_factory=list)
    extracted_request: Dict[str, Any] = Field(default_factory=dict)
    trip_plan: Optional[Dict[str, Any]] = None
    places: List[Dict[str, Any]] = Field(default_factory=list)
    workflow_steps: List[AgentWorkflowStep] = Field(default_factory=list)
    mode: str = "demo"  # demo | live
    ai_provider: str = "demo_orchestrator"
    maps_provider: str = "demo_maps"
    data_disclaimer: str = ""


class ConversationMessageResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    conversation_id: int
    role: str
    content: str
    metadata_json: Dict[str, Any] = Field(default_factory=dict)
    created_at: datetime


class ConversationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    title: str
    trip_context: Dict[str, Any] = Field(default_factory=dict)
    latest_plan: Dict[str, Any] = Field(default_factory=dict)
    created_at: datetime
    updated_at: datetime
    messages: List[ConversationMessageResponse] = Field(default_factory=list)


class ConversationSummaryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    title: str
    trip_context: Dict[str, Any] = Field(default_factory=dict)
    created_at: datetime
    updated_at: datetime


class TravelSearchRequest(BaseModel):
    query: str = Field(min_length=2, max_length=2000)
    origin: Optional[str] = None
    destination: Optional[str] = None
    duration_days: Optional[int] = Field(default=None, ge=1, le=14)
    travelers: Optional[int] = Field(default=None, ge=1, le=30)
    budget: Optional[float] = Field(default=None, ge=500)


class TravelSearchResponse(BaseModel):
    query: str
    mode: str
    maps_provider: str
    ai_provider: str
    extracted_request: Dict[str, Any] = Field(default_factory=dict)
    places: List[Dict[str, Any]] = Field(default_factory=list)
    route: Optional[Dict[str, Any]] = None
    trip_plan: Optional[Dict[str, Any]] = None
    reply: str
    data_disclaimer: str
