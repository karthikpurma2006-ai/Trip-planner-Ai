from datetime import datetime, timezone
from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    JSON,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship

from app.database.session import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Region(Base):
    __tablename__ = "regions"

    id = Column(Integer, primary_key=True, index=True)
    slug = Column(String(80), unique=True, nullable=False, index=True)
    name = Column(String(100), unique=True, nullable=False)
    description = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    states = relationship("IndianState", back_populates="region")
    union_territories = relationship("UnionTerritory", back_populates="region")


class IndianState(Base):
    __tablename__ = "states"

    id = Column(Integer, primary_key=True, index=True)
    region_id = Column(Integer, ForeignKey("regions.id", ondelete="RESTRICT"), nullable=False, index=True)
    slug = Column(String(100), unique=True, nullable=False, index=True)
    name = Column(String(120), unique=True, nullable=False)
    capital = Column(String(120), nullable=False)
    intro = Column(Text, nullable=False)
    highlights = Column(JSON, default=list, nullable=False)
    major_cities = Column(JSON, default=list, nullable=False)
    popular_attractions = Column(JSON, default=list, nullable=False)
    languages = Column(JSON, default=list, nullable=False)
    best_season = Column(String(200), nullable=False)
    tourism_website = Column(String(300), nullable=True)
    hero_image = Column(String(500), nullable=False)
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    region = relationship("Region", back_populates="states")
    destinations = relationship("TourismDestination", back_populates="state", cascade="all, delete-orphan")


class UnionTerritory(Base):
    __tablename__ = "union_territories"

    id = Column(Integer, primary_key=True, index=True)
    region_id = Column(Integer, ForeignKey("regions.id", ondelete="RESTRICT"), nullable=False, index=True)
    slug = Column(String(100), unique=True, nullable=False, index=True)
    name = Column(String(140), unique=True, nullable=False)
    capital = Column(String(120), nullable=False)
    intro = Column(Text, nullable=False)
    highlights = Column(JSON, default=list, nullable=False)
    major_cities = Column(JSON, default=list, nullable=False)
    popular_attractions = Column(JSON, default=list, nullable=False)
    languages = Column(JSON, default=list, nullable=False)
    best_season = Column(String(200), nullable=False)
    tourism_website = Column(String(300), nullable=True)
    hero_image = Column(String(500), nullable=False)
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    region = relationship("Region", back_populates="union_territories")
    destinations = relationship("TourismDestination", back_populates="union_territory", cascade="all, delete-orphan")


class DestinationCategory(Base):
    __tablename__ = "destination_categories"

    id = Column(Integer, primary_key=True, index=True)
    slug = Column(String(80), unique=True, nullable=False, index=True)
    name = Column(String(100), unique=True, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    destinations = relationship("TourismDestination", back_populates="category_rel")


class TourismDestination(Base):
    __tablename__ = "destinations"

    id = Column(Integer, primary_key=True, index=True)
    slug = Column(String(160), unique=True, nullable=False, index=True)
    name = Column(String(180), nullable=False, index=True)
    division_type = Column(String(30), nullable=False, index=True)  # state | union_territory
    state_id = Column(Integer, ForeignKey("states.id", ondelete="CASCADE"), nullable=True, index=True)
    ut_id = Column(Integer, ForeignKey("union_territories.id", ondelete="CASCADE"), nullable=True, index=True)
    division_slug = Column(String(100), nullable=False, index=True)
    division_name = Column(String(140), nullable=False)
    region_name = Column(String(80), nullable=False, index=True)
    district = Column(String(120), nullable=False, index=True)
    category_id = Column(Integer, ForeignKey("destination_categories.id", ondelete="SET NULL"), nullable=True)
    category = Column(String(80), nullable=False, index=True)
    tags = Column(JSON, default=list, nullable=False)
    description = Column(Text, nullable=False)
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    featured_image = Column(String(500), nullable=False)
    best_season = Column(String(160), nullable=True)
    suggested_duration = Column(String(80), nullable=True)
    permit_info = Column(String(300), nullable=True)
    travel_tips = Column(Text, nullable=True)
    is_family_friendly = Column(Boolean, default=True, nullable=False, index=True)
    is_adventure = Column(Boolean, default=False, nullable=False, index=True)
    budget_tier = Column(String(30), default="mid", nullable=False, index=True)  # budget | mid | luxury
    data_source = Column(String(40), default="curated_seed", nullable=False)
    is_verified = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    state = relationship("IndianState", back_populates="destinations")
    union_territory = relationship("UnionTerritory", back_populates="destinations")
    category_rel = relationship("DestinationCategory", back_populates="destinations")
    photos = relationship(
        "DestinationPhoto",
        back_populates="destination",
        cascade="all, delete-orphan",
        order_by="DestinationPhoto.order_index",
    )
    favorites = relationship("DestinationFavorite", back_populates="destination", cascade="all, delete-orphan")

    __table_args__ = (
        Index("ix_destinations_div_cat", "division_slug", "category"),
    )


class DestinationPhoto(Base):
    __tablename__ = "destination_photos"

    id = Column(Integer, primary_key=True, index=True)
    destination_id = Column(Integer, ForeignKey("destinations.id", ondelete="CASCADE"), nullable=False, index=True)
    url = Column(String(500), nullable=False)
    caption = Column(String(240), nullable=True)
    source = Column(String(60), default="curated_seed", nullable=False)
    order_index = Column(Integer, default=0, nullable=False)

    destination = relationship("TourismDestination", back_populates="photos")


class DestinationFavorite(Base):
    __tablename__ = "destination_favorites"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    destination_id = Column(Integer, ForeignKey("destinations.id", ondelete="CASCADE"), nullable=False, index=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    destination = relationship("TourismDestination", back_populates="favorites")

    __table_args__ = (
        UniqueConstraint("user_id", "destination_id", name="uq_user_destination_favorite"),
    )
