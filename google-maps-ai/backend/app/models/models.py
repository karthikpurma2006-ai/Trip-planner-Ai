from datetime import datetime, timezone
from sqlalchemy import (
    Boolean,
    Column,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    JSON,
    String,
    Text,
)
from sqlalchemy.orm import relationship

from app.database.session import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(255), unique=True, nullable=False, index=True)
    hashed_password = Column(String(255), nullable=False)
    full_name = Column(String(150), nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    profile = relationship("UserProfile", back_populates="user", uselist=False, cascade="all, delete-orphan")
    preferences = relationship("TravelPreference", back_populates="user", uselist=False, cascade="all, delete-orphan")
    trips = relationship("Trip", back_populates="user", cascade="all, delete-orphan")
    saved_places = relationship("SavedPlace", back_populates="user", cascade="all, delete-orphan")
    conversations = relationship("Conversation", back_populates="user", cascade="all, delete-orphan")


class UserProfile(Base):
    __tablename__ = "user_profiles"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    phone = Column(String(30), nullable=True)
    home_city = Column(String(120), nullable=True, default="Bengaluru")
    bio = Column(Text, nullable=True)
    avatar_url = Column(String(500), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    user = relationship("User", back_populates="profile")


class TravelPreference(Base):
    __tablename__ = "travel_preferences"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    preferred_travel_style = Column(String(80), default="Road Trip & Nature", nullable=False)
    preferred_budget = Column(Float, default=15000.0, nullable=False)
    favorite_activities = Column(JSON, default=list, nullable=False)
    preferred_accommodation = Column(String(80), default="Boutique Stay / Resort", nullable=False)
    food_preferences = Column(String(120), default="Local & South Indian Cuisine", nullable=False)
    preferred_travel_mode = Column(String(60), default="Car", nullable=False)
    vehicle_mileage_km_per_l = Column(Float, default=15.0, nullable=False)
    fuel_price_per_l = Column(Float, default=102.0, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    user = relationship("User", back_populates="preferences")


class Trip(Base):
    __tablename__ = "trips"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    title = Column(String(200), nullable=False)
    origin = Column(String(150), nullable=False)
    destination = Column(String(150), nullable=False, index=True)
    origin_lat = Column(Float, nullable=True)
    origin_lng = Column(Float, nullable=True)
    destination_lat = Column(Float, nullable=True)
    destination_lng = Column(Float, nullable=True)
    start_date = Column(Date, nullable=True)
    end_date = Column(Date, nullable=True)
    duration_days = Column(Integer, nullable=False, default=3)
    travelers = Column(Integer, nullable=False, default=2)
    total_budget = Column(Float, nullable=False, default=10000.0)
    estimated_cost = Column(Float, nullable=False, default=0.0)
    travel_mode = Column(String(60), nullable=False, default="Car")
    interests = Column(JSON, default=list, nullable=False)
    status = Column(String(30), nullable=False, default="planned", index=True)  # planned | upcoming | completed
    data_source = Column(String(40), nullable=False, default="demo")  # demo | live_google_maps
    route_summary = Column(JSON, default=dict, nullable=False)
    budget_breakdown = Column(JSON, default=dict, nullable=False)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    user = relationship("User", back_populates="trips")
    days = relationship(
        "TripDay",
        back_populates="trip",
        cascade="all, delete-orphan",
        order_by="TripDay.day_number",
    )

    __table_args__ = (
        Index("ix_trips_user_status", "user_id", "status"),
    )


class TripDay(Base):
    __tablename__ = "trip_days"

    id = Column(Integer, primary_key=True, index=True)
    trip_id = Column(Integer, ForeignKey("trips.id", ondelete="CASCADE"), nullable=False, index=True)
    day_number = Column(Integer, nullable=False)
    title = Column(String(200), nullable=False)
    summary = Column(Text, nullable=True)
    date_label = Column(String(50), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    trip = relationship("Trip", back_populates="days")
    items = relationship(
        "ItineraryItem",
        back_populates="trip_day",
        cascade="all, delete-orphan",
        order_by="ItineraryItem.order_index",
    )


class ItineraryItem(Base):
    __tablename__ = "itinerary_items"

    id = Column(Integer, primary_key=True, index=True)
    trip_day_id = Column(Integer, ForeignKey("trip_days.id", ondelete="CASCADE"), nullable=False, index=True)
    order_index = Column(Integer, nullable=False, default=0)
    place_id = Column(String(150), nullable=True)
    place_name = Column(String(200), nullable=False)
    category = Column(String(80), nullable=False, default="attraction")
    description = Column(Text, nullable=True)
    location_address = Column(String(300), nullable=True)
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)
    arrival_time = Column(String(40), nullable=True)
    duration_minutes = Column(Integer, nullable=True, default=60)
    distance_from_prev_km = Column(Float, nullable=True)
    travel_minutes_from_prev = Column(Integer, nullable=True)
    estimated_expense = Column(Float, nullable=True, default=0.0)
    rating = Column(Float, nullable=True)
    image_url = Column(String(500), nullable=True)
    is_verified = Column(Boolean, default=False, nullable=False)
    data_source = Column(String(40), default="demo", nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    trip_day = relationship("TripDay", back_populates="items")


class SavedPlace(Base):
    __tablename__ = "saved_places"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    external_place_id = Column(String(180), nullable=True, index=True)
    name = Column(String(200), nullable=False)
    category = Column(String(80), nullable=False, default="destination")  # destination | restaurant | attraction | hotel
    address = Column(String(300), nullable=True)
    city = Column(String(120), nullable=True)
    state = Column(String(120), nullable=True)
    description = Column(Text, nullable=True)
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)
    rating = Column(Float, nullable=True)
    image_url = Column(String(500), nullable=True)
    data_source = Column(String(40), nullable=False, default="demo")
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    user = relationship("User", back_populates="saved_places")

    __table_args__ = (
        Index("ix_saved_places_user_cat", "user_id", "category"),
    )


class Conversation(Base):
    __tablename__ = "conversations"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    title = Column(String(200), nullable=False, default="New Road Trip")
    trip_context = Column(JSON, default=dict, nullable=False)
    latest_plan = Column(JSON, default=dict, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    user = relationship("User", back_populates="conversations")
    messages = relationship(
        "ConversationMessage",
        back_populates="conversation",
        cascade="all, delete-orphan",
        order_by="ConversationMessage.created_at",
    )


class ConversationMessage(Base):
    __tablename__ = "conversation_messages"

    id = Column(Integer, primary_key=True, index=True)
    conversation_id = Column(Integer, ForeignKey("conversations.id", ondelete="CASCADE"), nullable=False, index=True)
    role = Column(String(30), nullable=False)  # user | assistant | system
    content = Column(Text, nullable=False)
    metadata_json = Column(JSON, default=dict, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    conversation = relationship("Conversation", back_populates="messages")


class TripFormRequest(Base):
    __tablename__ = "trip_form_requests"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=True, index=True)
    session_id = Column(String(80), nullable=True, index=True)
    origin = Column(String(200), nullable=False)
    destination = Column(String(200), nullable=False)
    origin_coordinates = Column(JSON, nullable=True)
    destination_coordinates = Column(JSON, nullable=True)
    transport_mode = Column(String(40), nullable=False, default="CAR")
    custom_transport = Column(String(100), nullable=True)
    travel_group = Column(String(40), nullable=False, default="COUPLE")
    traveller_count = Column(Integer, nullable=True)
    departure_date = Column(String(40), nullable=True)
    return_date = Column(String(40), nullable=True)
    flexible_dates = Column(Boolean, default=False, nullable=False)
    trip_duration = Column(Integer, nullable=False, default=3)
    budget = Column(Float, nullable=True)
    budget_type = Column(String(20), nullable=False, default="TOTAL")  # TOTAL | PER_PERSON
    budget_tier = Column(String(20), nullable=True)
    interests = Column(JSON, default=list, nullable=False)
    preferences = Column(JSON, default=list, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
