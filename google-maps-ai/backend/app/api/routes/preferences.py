from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.security import get_current_user
from app.database.session import get_db
from app.models.models import TravelPreference, User
from app.schemas.preferences import TravelPreferenceResponse, TravelPreferenceUpdate

router = APIRouter(prefix="/api/preferences", tags=["Preferences"])


def _get_or_create_prefs(user: User, db: Session) -> TravelPreference:
    prefs = db.query(TravelPreference).filter(TravelPreference.user_id == user.id).first()
    if not prefs:
        prefs = TravelPreference(user_id=user.id)
        db.add(prefs)
        db.commit()
        db.refresh(prefs)
    return prefs


@router.get("", response_model=TravelPreferenceResponse)
def get_preferences(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return _get_or_create_prefs(current_user, db)


@router.put("", response_model=TravelPreferenceResponse)
def update_preferences(
    payload: TravelPreferenceUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    prefs = _get_or_create_prefs(current_user, db)
    updates = payload.model_dump(exclude_unset=True)
    for field, value in updates.items():
        setattr(prefs, field, value)
    db.commit()
    db.refresh(prefs)
    return prefs
