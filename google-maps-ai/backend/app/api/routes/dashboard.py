from collections import Counter
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import get_current_user
from app.database.session import get_db
from app.models.models import Conversation, SavedPlace, Trip, User
from app.schemas.dashboard import DashboardStatsResponse

router = APIRouter(prefix="/api/dashboard", tags=["Dashboard"])


@router.get("/stats", response_model=DashboardStatsResponse)
def get_dashboard_stats(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    settings = get_settings()
    trips = (
        db.query(Trip)
        .filter(Trip.user_id == current_user.id)
        .order_by(Trip.updated_at.desc())
        .all()
    )
    saved_count = db.query(SavedPlace).filter(SavedPlace.user_id == current_user.id).count()
    conv_count = db.query(Conversation).filter(Conversation.user_id == current_user.id).count()

    upcoming = sum(1 for t in trips if t.status == "upcoming")
    completed = sum(1 for t in trips if t.status == "completed")
    planned = sum(1 for t in trips if t.status == "planned")
    total_spend = round(sum(float(t.estimated_cost or t.total_budget or 0.0) for t in trips), 0)
    total_distance = round(
        sum(float((t.route_summary or {}).get("round_trip_distance_km") or 0.0) for t in trips),
        1,
    )

    dest_counter = Counter(t.destination for t in trips if t.destination)
    top_destinations = [{"name": k, "count": v} for k, v in dest_counter.most_common(5)]

    status_breakdown = [
        {"status": "Planned", "count": planned},
        {"status": "Upcoming", "count": upcoming},
        {"status": "Completed", "count": completed},
    ]

    recent_trips = [
        {
            "id": t.id,
            "title": t.title,
            "origin": t.origin,
            "destination": t.destination,
            "duration_days": t.duration_days,
            "estimated_cost": t.estimated_cost,
            "total_budget": t.total_budget,
            "status": t.status,
            "data_source": t.data_source,
            "updated_at": t.updated_at.isoformat(),
        }
        for t in trips[:5]
    ]

    return DashboardStatsResponse(
        total_trips=len(trips),
        upcoming_trips=upcoming,
        completed_trips=completed,
        planned_trips=planned,
        saved_places_count=saved_count,
        conversations_count=conv_count,
        total_estimated_spend=total_spend,
        total_distance_km=total_distance,
        top_destinations=top_destinations,
        status_breakdown=status_breakdown,
        recent_trips=recent_trips,
        app_mode="demo" if settings.is_demo_mode else "live",
    )
