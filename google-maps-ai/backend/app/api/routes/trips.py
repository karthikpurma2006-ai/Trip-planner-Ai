from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session, joinedload

from app.core.security import get_current_user
from app.database.session import get_db
from app.models.models import ItineraryItem, Trip, TripDay, User
from app.schemas.trip import TripCreateRequest, TripResponse, TripUpdateRequest

router = APIRouter(prefix="/api/trips", tags=["Trips"])


def _get_owned_trip(trip_id: int, user: User, db: Session) -> Trip:
    trip = (
        db.query(Trip)
        .options(joinedload(Trip.days).joinedload(TripDay.items))
        .filter(Trip.id == trip_id)
        .first()
    )
    if not trip:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Trip not found.")
    if trip.user_id != user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You do not have permission to access this trip.")
    return trip


def _replace_trip_days(trip: Trip, days_payload: list, db: Session) -> None:
    trip.days.clear()
    db.flush()
    for day_in in days_payload:
        day_obj = TripDay(
            trip_id=trip.id,
            day_number=day_in.day_number,
            title=day_in.title,
            summary=day_in.summary,
            date_label=day_in.date_label,
        )
        db.add(day_obj)
        db.flush()
        for idx, item_in in enumerate(day_in.items):
            item_obj = ItineraryItem(
                trip_day_id=day_obj.id,
                order_index=item_in.order_index if item_in.order_index is not None else idx,
                place_id=item_in.place_id,
                place_name=item_in.place_name,
                category=item_in.category,
                description=item_in.description,
                location_address=item_in.location_address,
                latitude=item_in.latitude,
                longitude=item_in.longitude,
                arrival_time=item_in.arrival_time,
                duration_minutes=item_in.duration_minutes,
                distance_from_prev_km=item_in.distance_from_prev_km,
                travel_minutes_from_prev=item_in.travel_minutes_from_prev,
                estimated_expense=item_in.estimated_expense,
                rating=item_in.rating,
                image_url=item_in.image_url,
                is_verified=item_in.is_verified,
                data_source=item_in.data_source,
            )
            db.add(item_obj)


@router.post("", response_model=TripResponse, status_code=status.HTTP_201_CREATED)
def create_trip(
    payload: TripCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    trip = Trip(
        user_id=current_user.id,
        title=payload.title,
        origin=payload.origin,
        destination=payload.destination,
        origin_lat=payload.origin_lat,
        origin_lng=payload.origin_lng,
        destination_lat=payload.destination_lat,
        destination_lng=payload.destination_lng,
        start_date=payload.start_date,
        end_date=payload.end_date,
        duration_days=payload.duration_days,
        travelers=payload.travelers,
        total_budget=payload.total_budget,
        estimated_cost=payload.estimated_cost,
        travel_mode=payload.travel_mode,
        interests=payload.interests,
        status=payload.status,
        data_source=payload.data_source,
        route_summary=payload.route_summary,
        budget_breakdown=payload.budget_breakdown,
        notes=payload.notes,
    )
    db.add(trip)
    db.flush()
    if payload.days:
        _replace_trip_days(trip, payload.days, db)
    db.commit()
    return _get_owned_trip(trip.id, current_user, db)


@router.get("", response_model=List[TripResponse])
def list_trips(
    status_filter: Optional[str] = Query(default=None, alias="status"),
    search: Optional[str] = Query(default=None),
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = (
        db.query(Trip)
        .options(joinedload(Trip.days).joinedload(TripDay.items))
        .filter(Trip.user_id == current_user.id)
    )
    if status_filter and status_filter != "all":
        query = query.filter(Trip.status == status_filter)
    if search and search.strip():
        like = f"%{search.strip()}%"
        query = query.filter((Trip.title.ilike(like)) | (Trip.destination.ilike(like)) | (Trip.origin.ilike(like)))
    return query.order_by(Trip.updated_at.desc()).offset(skip).limit(limit).all()


@router.get("/{trip_id}", response_model=TripResponse)
def get_trip(
    trip_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return _get_owned_trip(trip_id, current_user, db)


@router.put("/{trip_id}", response_model=TripResponse)
def update_trip(
    trip_id: int,
    payload: TripUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    trip = _get_owned_trip(trip_id, current_user, db)
    update_data = payload.model_dump(exclude_unset=True, exclude={"days"})
    for field, value in update_data.items():
        setattr(trip, field, value)

    if payload.days is not None:
        _replace_trip_days(trip, payload.days, db)

    db.commit()
    return _get_owned_trip(trip.id, current_user, db)


@router.delete("/{trip_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_trip(
    trip_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    trip = _get_owned_trip(trip_id, current_user, db)
    db.delete(trip)
    db.commit()


@router.post("/{trip_id}/duplicate", response_model=TripResponse, status_code=status.HTTP_201_CREATED)
def duplicate_trip(
    trip_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    source = _get_owned_trip(trip_id, current_user, db)
    clone = Trip(
        user_id=current_user.id,
        title=f"{source.title} (Copy)",
        origin=source.origin,
        destination=source.destination,
        origin_lat=source.origin_lat,
        origin_lng=source.origin_lng,
        destination_lat=source.destination_lat,
        destination_lng=source.destination_lng,
        start_date=source.start_date,
        end_date=source.end_date,
        duration_days=source.duration_days,
        travelers=source.travelers,
        total_budget=source.total_budget,
        estimated_cost=source.estimated_cost,
        travel_mode=source.travel_mode,
        interests=list(source.interests or []),
        status="planned",
        data_source=source.data_source,
        route_summary=dict(source.route_summary or {}),
        budget_breakdown=dict(source.budget_breakdown or {}),
        notes=source.notes,
    )
    db.add(clone)
    db.flush()

    for day in source.days:
        new_day = TripDay(
            trip_id=clone.id,
            day_number=day.day_number,
            title=day.title,
            summary=day.summary,
            date_label=day.date_label,
        )
        db.add(new_day)
        db.flush()
        for item in day.items:
            db.add(
                ItineraryItem(
                    trip_day_id=new_day.id,
                    order_index=item.order_index,
                    place_id=item.place_id,
                    place_name=item.place_name,
                    category=item.category,
                    description=item.description,
                    location_address=item.location_address,
                    latitude=item.latitude,
                    longitude=item.longitude,
                    arrival_time=item.arrival_time,
                    duration_minutes=item.duration_minutes,
                    distance_from_prev_km=item.distance_from_prev_km,
                    travel_minutes_from_prev=item.travel_minutes_from_prev,
                    estimated_expense=item.estimated_expense,
                    rating=item.rating,
                    image_url=item.image_url,
                    is_verified=item.is_verified,
                    data_source=item.data_source,
                )
            )
    db.commit()
    return _get_owned_trip(clone.id, current_user, db)


@router.patch("/{trip_id}/complete", response_model=TripResponse)
def mark_trip_completed(
    trip_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    trip = _get_owned_trip(trip_id, current_user, db)
    trip.status = "completed" if trip.status != "completed" else "planned"
    db.commit()
    return _get_owned_trip(trip.id, current_user, db)
