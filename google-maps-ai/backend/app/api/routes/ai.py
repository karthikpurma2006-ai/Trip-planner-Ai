from typing import Any, Dict, List, Optional
from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session, joinedload

from app.agents.demo_ai_agent import (
    build_trip_plan_from_context,
    default_workflow_steps,
    parse_natural_language_request,
    refine_trip_plan,
)
from app.agents.orchestrator import clear_session_memory, handle_ai_chat
from app.core.config import get_settings
from app.core.rate_limit import limiter
from app.core.security import get_current_user, get_optional_user
from app.database.session import get_db
from app.models.models import Conversation, ConversationMessage, TravelPreference, TripFormRequest, User
from app.schemas.ai import (
    AIChatRequest,
    AIChatResponse,
    ConversationResponse,
    ConversationSummaryResponse,
    GenerateItineraryRequest,
    RefineItineraryRequest,
    TravelDetailsFormPayload,
    TravelSearchRequest,
    TravelSearchResponse,
)
from app.services.maps_provider import get_maps_provider

router = APIRouter(prefix="/api/ai", tags=["AI Travel Planner"])


def _get_user_prefs_dict(user: Optional[User]) -> Dict[str, Any]:
    if not user:
        return {}
    prefs: Dict[str, Any] = {}
    if user.profile and user.profile.home_city:
        prefs["home_city"] = user.profile.home_city
    if user.preferences:
        prefs.update({
            "preferred_budget": user.preferences.preferred_budget,
            "favorite_activities": user.preferences.favorite_activities,
            "preferred_travel_mode": user.preferences.preferred_travel_mode,
            "preferred_accommodation": user.preferences.preferred_accommodation,
            "food_preferences": user.preferences.food_preferences,
        })
    return prefs


@router.post("/chat", response_model=AIChatResponse)
@limiter.limit("30/minute")
async def ai_chat(
    request: Request,
    payload: AIChatRequest,
    current_user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    conv: Optional[Conversation] = None
    existing_context: Dict[str, Any] = dict(payload.trip_context or {})
    current_plan: Optional[Dict[str, Any]] = payload.current_plan
    history: List[Dict[str, str]] = [
        {"role": m.role, "content": m.content} for m in (payload.history or [])
    ]

    if payload.conversation_id and current_user:
        conv = (
            db.query(Conversation)
            .options(joinedload(Conversation.messages))
            .filter(Conversation.id == payload.conversation_id, Conversation.user_id == current_user.id)
            .first()
        )
        if not conv:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found.")
        db_ctx = dict(conv.trip_context or {})
        db_ctx.update(existing_context)
        existing_context = db_ctx
        if not current_plan and conv.latest_plan:
            current_plan = dict(conv.latest_plan)
        if not history and conv.messages:
            history = [{"role": m.role, "content": m.content} for m in conv.messages]

    response = await handle_ai_chat(
        message=payload.message,
        user_id=str(current_user.id) if current_user else "guest_demo",
        session_id=payload.session_id or (f"conv_{conv.id}" if conv else None),
        history=history,
        existing_context=existing_context,
        current_plan=current_plan,
        user_preferences=_get_user_prefs_dict(current_user),
        assumptions=payload.assumptions,
    )

    if current_user:
        if not conv:
            title = (
                response.trip_plan.get("title")
                if response.trip_plan
                else payload.message[:60]
            )
            conv = Conversation(
                user_id=current_user.id,
                title=title,
                trip_context=dict(response.extracted_request or {}),
                latest_plan=dict(response.trip_plan or {}),
            )
            db.add(conv)
            db.flush()
        else:
            conv.trip_context = dict(response.extracted_request or conv.trip_context or {})
            if response.trip_plan:
                conv.latest_plan = dict(response.trip_plan)
                conv.title = response.trip_plan.get("title", conv.title)

        db.add(
            ConversationMessage(
                conversation_id=conv.id,
                role="user",
                content=payload.message,
                metadata_json={},
            )
        )
        db.add(
            ConversationMessage(
                conversation_id=conv.id,
                role="assistant",
                content=response.reply,
                metadata_json={
                    "mode": response.mode,
                    "needs_clarification": response.needs_clarification,
                    "has_plan": bool(response.trip_plan),
                },
            )
        )
        db.commit()
        response.conversation_id = conv.id

    return response


@router.post("/plan-from-form", response_model=AIChatResponse)
@limiter.limit("30/minute")
async def plan_from_travel_form(
    request: Request,
    payload: TravelDetailsFormPayload,
    current_user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    if payload.departure_date and payload.return_date and payload.return_date < payload.departure_date:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Return date must be on or after the departure date.",
        )
    if payload.transport_mode == "OTHER" and not (payload.custom_transport or "").strip():
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Please specify your transport method when selecting Other.",
        )

    default_count = {"SOLO": 1, "COUPLE": 2, "FAMILY": 4, "FRIENDS": 4, "GROUP": 6}.get(payload.travel_group, 2)
    effective_travelers = payload.traveller_count or default_count

    tier_budget_map = {"BUDGET": 6000.0, "MODERATE": 15000.0, "PREMIUM": 30000.0, "LUXURY": 60000.0}
    effective_budget = payload.budget if payload.budget is not None else tier_budget_map.get(payload.budget_tier or "", None)

    assumptions = payload.assumptions
    if payload.budget_tier in ("BUDGET", "MODERATE"):
        from app.schemas.ai import BudgetAssumptions
        assumptions = assumptions or BudgetAssumptions(
            accommodation_tier="budget" if payload.budget_tier == "BUDGET" else "mid",
            food_tier="budget" if payload.budget_tier == "BUDGET" else "mid",
        )
    elif payload.budget_tier in ("PREMIUM", "LUXURY"):
        from app.schemas.ai import BudgetAssumptions
        assumptions = assumptions or BudgetAssumptions(accommodation_tier="luxury", food_tier="luxury")

    # Persist structured form submission and update authenticated user's travel preferences
    form_row = TripFormRequest(
        user_id=current_user.id if current_user else None,
        session_id=payload.session_id,
        origin=payload.origin,
        destination=payload.destination,
        origin_coordinates=payload.origin_coordinates.model_dump() if payload.origin_coordinates else None,
        destination_coordinates=payload.destination_coordinates.model_dump() if payload.destination_coordinates else None,
        transport_mode=payload.transport_mode,
        custom_transport=payload.custom_transport,
        travel_group=payload.travel_group,
        traveller_count=payload.traveller_count,
        departure_date=payload.departure_date,
        return_date=payload.return_date,
        flexible_dates=payload.flexible_dates,
        trip_duration=payload.trip_duration,
        budget=effective_budget,
        budget_type=payload.budget_type,
        budget_tier=payload.budget_tier,
        interests=payload.interests,
        preferences=payload.preferences,
    )
    db.add(form_row)

    if current_user:
        pref = db.query(TravelPreference).filter(TravelPreference.user_id == current_user.id).first()
        if pref:
            pref.preferred_travel_mode = payload.custom_transport if payload.transport_mode == "OTHER" else payload.transport_mode.title()
            if effective_budget:
                pref.preferred_budget = float(effective_budget)
            if payload.interests:
                pref.favorite_activities = payload.interests[:8]
    db.commit()

    combined_interests = list(payload.interests or []) + [
        p for p in (payload.preferences or []) if p not in (payload.interests or [])
    ]
    structured_ctx: Dict[str, Any] = {
        "origin": payload.origin,
        "destination": payload.destination,
        "origin_coordinates": payload.origin_coordinates.model_dump() if payload.origin_coordinates else None,
        "destination_coordinates": payload.destination_coordinates.model_dump() if payload.destination_coordinates else None,
        "transport_mode": payload.transport_mode,
        "travel_mode": payload.custom_transport if payload.transport_mode == "OTHER" else payload.transport_mode,
        "custom_transport": payload.custom_transport,
        "travel_group": payload.travel_group,
        "travelers": effective_travelers,
        "traveller_count": payload.traveller_count,
        "duration_days": payload.trip_duration,
        "departure_date": payload.departure_date,
        "return_date": payload.return_date,
        "flexible_dates": payload.flexible_dates,
        "budget": effective_budget,
        "budget_type": payload.budget_type,
        "budget_tier": payload.budget_tier,
        "interests": combined_interests or ["Nature", "Sightseeing", "Local Food"],
        "preferences": payload.preferences,
    }

    transport_text = payload.custom_transport if payload.transport_mode == "OTHER" else payload.transport_mode.lower()
    budget_text = (
        f" Budget: ₹{effective_budget:,.0f} ({'per person' if payload.budget_type == 'PER_PERSON' else 'total'})."
        if effective_budget
        else ""
    )
    dates_text = (
        " Flexible dates."
        if payload.flexible_dates
        else (f" Dates: {payload.departure_date} to {payload.return_date or 'TBD'}." if payload.departure_date else "")
    )
    summary_prompt = (
        f"Plan a {payload.trip_duration}-day {transport_text} trip from {payload.origin} to {payload.destination} "
        f"({payload.travel_group.lower()}, {effective_travelers} traveller{'s' if effective_travelers > 1 else ''})."
        f"{budget_text}{dates_text}"
        + (f" Interests: {', '.join(payload.interests)}." if payload.interests else "")
    )

    conv: Optional[Conversation] = None
    if payload.conversation_id and current_user:
        conv = (
            db.query(Conversation)
            .filter(Conversation.id == payload.conversation_id, Conversation.user_id == current_user.id)
            .first()
        )
        if not conv:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found.")

    response = await handle_ai_chat(
        message=summary_prompt,
        user_id=str(current_user.id) if current_user else "guest_demo",
        session_id=payload.session_id or (f"conv_{conv.id}" if conv else None),
        existing_context=structured_ctx,
        user_preferences=_get_user_prefs_dict(current_user),
        assumptions=assumptions,
        plan_ready_from_form=True,
    )

    if current_user:
        if not conv:
            title = response.trip_plan.get("title") if response.trip_plan else f"{payload.origin} to {payload.destination}"
            conv = Conversation(
                user_id=current_user.id,
                title=title,
                trip_context=dict(response.extracted_request or structured_ctx),
                latest_plan=dict(response.trip_plan or {}),
            )
            db.add(conv)
            db.flush()
        else:
            conv.trip_context = dict(response.extracted_request or structured_ctx)
            if response.trip_plan:
                conv.latest_plan = dict(response.trip_plan)
                conv.title = response.trip_plan.get("title", conv.title)

        db.add(ConversationMessage(conversation_id=conv.id, role="user", content=summary_prompt, metadata_json={"source": "travel_form"}))
        db.add(ConversationMessage(conversation_id=conv.id, role="assistant", content=response.reply, metadata_json={"mode": response.mode}))
        db.commit()
        response.conversation_id = conv.id

    return response


@router.post("/generate-itinerary", response_model=AIChatResponse)
@limiter.limit("30/minute")
async def generate_itinerary(
    request: Request,
    payload: GenerateItineraryRequest,
    current_user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    if payload.prompt:
        return await ai_chat(
            request=request,
            payload=AIChatRequest(
                message=payload.prompt,
                conversation_id=payload.conversation_id,
                assumptions=payload.assumptions,
            ),
            current_user=current_user,
            db=db,
        )

    if not payload.structured:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Provide either a natural-language prompt or structured trip parameters.",
        )

    s = payload.structured
    ctx = {
        "origin": s.origin,
        "destination": s.destination,
        "duration_days": s.duration_days,
        "travelers": s.travelers,
        "budget": s.budget,
        "travel_dates": s.travel_dates,
        "travel_mode": s.travel_mode,
        "interests": s.interests or ["Nature", "Sightseeing", "Local Food"],
    }
    settings = get_settings()
    maps_provider = get_maps_provider()

    if settings.is_ai_live:
        prompt_str = (
            f"Plan a {s.duration_days}-day {s.travel_mode} road trip from {s.origin} to {s.destination} "
            f"for {s.travelers} people with a total budget of ₹{s.budget:.0f}. "
            f"Interests: {', '.join(ctx['interests'])}."
        )
        return await handle_ai_chat(
            message=prompt_str,
            user_id=str(current_user.id) if current_user else "guest_demo",
            existing_context=ctx,
            user_preferences=_get_user_prefs_dict(current_user),
            assumptions=payload.assumptions or s.assumptions,
        )

    plan = await build_trip_plan_from_context(
        ctx=ctx,
        maps_provider=maps_provider,
        assumptions=payload.assumptions or s.assumptions,
        mode="demo",
        ai_provider="demo_orchestrator",
    )
    return AIChatResponse(
        reply=f"Generated a {s.duration_days}-day road trip itinerary from {s.origin} to {s.destination}.",
        needs_clarification=False,
        extracted_request=ctx,
        trip_plan=plan,
        workflow_steps=default_workflow_steps("demo"),
        mode="demo",
        ai_provider="demo_orchestrator",
        maps_provider="live_google_maps" if settings.is_maps_live else "demo_maps",
        data_disclaimer="DEMO MODE: Sample itinerary and transparent cost estimates.",
    )


@router.post("/refine-itinerary", response_model=AIChatResponse)
@limiter.limit("30/minute")
async def refine_itinerary(
    request: Request,
    payload: RefineItineraryRequest,
    current_user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    settings = get_settings()
    maps_provider = get_maps_provider()

    if settings.is_ai_live:
        return await handle_ai_chat(
            message=payload.instruction,
            user_id=str(current_user.id) if current_user else "guest_demo",
            current_plan=payload.current_plan,
            user_preferences=_get_user_prefs_dict(current_user),
            assumptions=payload.assumptions,
        )

    updated_plan, summary = await refine_trip_plan(
        instruction=payload.instruction,
        current_plan=payload.current_plan,
        maps_provider=maps_provider,
        assumptions=payload.assumptions,
        day_number=payload.day_number,
    )

    if payload.conversation_id and current_user:
        conv = (
            db.query(Conversation)
            .filter(Conversation.id == payload.conversation_id, Conversation.user_id == current_user.id)
            .first()
        )
        if conv:
            conv.latest_plan = updated_plan
            db.add(ConversationMessage(conversation_id=conv.id, role="user", content=payload.instruction, metadata_json={}))
            db.add(ConversationMessage(conversation_id=conv.id, role="assistant", content=summary, metadata_json={"mode": "demo"}))
            db.commit()

    return AIChatResponse(
        conversation_id=payload.conversation_id,
        reply=summary,
        needs_clarification=False,
        extracted_request={
            "origin": updated_plan.get("origin"),
            "destination": updated_plan.get("destination"),
            "duration_days": updated_plan.get("duration_days"),
            "travelers": updated_plan.get("travelers"),
            "budget": updated_plan.get("total_budget"),
        },
        trip_plan=updated_plan,
        workflow_steps=default_workflow_steps("demo"),
        mode="demo",
        ai_provider="demo_orchestrator",
        maps_provider="live_google_maps" if settings.is_maps_live else "demo_maps",
        data_disclaimer="DEMO MODE: Sample itinerary updated while preserving trip context.",
    )


@router.get("/conversations", response_model=List[ConversationSummaryResponse])
def list_conversations(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return (
        db.query(Conversation)
        .filter(Conversation.user_id == current_user.id)
        .order_by(Conversation.updated_at.desc())
        .limit(50)
        .all()
    )


@router.get("/conversations/{conversation_id}", response_model=ConversationResponse)
def get_conversation(
    conversation_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    conv = (
        db.query(Conversation)
        .options(joinedload(Conversation.messages))
        .filter(Conversation.id == conversation_id)
        .first()
    )
    if not conv:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found.")
    if conv.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied.")
    return conv


@router.delete("/conversations/{conversation_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_conversation(
    conversation_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    conv = db.query(Conversation).filter(Conversation.id == conversation_id).first()
    if not conv:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found.")
    if conv.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied.")
    clear_session_memory(str(current_user.id), f"conv_{conv.id}")
    db.delete(conv)
    db.commit()


@router.post("/sessions/{session_id}/clear", status_code=status.HTTP_204_NO_CONTENT)
def clear_chat_session(
    session_id: str,
    current_user: Optional[User] = Depends(get_optional_user),
):
    uid = str(current_user.id) if current_user else "guest_demo"
    clear_session_memory(uid, session_id)


@router.post("/travel-search", response_model=TravelSearchResponse)
@limiter.limit("30/minute")
async def ai_travel_search(
    request: Request,
    payload: TravelSearchRequest,
    current_user: Optional[User] = Depends(get_optional_user),
):
    """
    Combined natural-language AI + Google Maps Places & Routes search endpoint.
    Extracts origin/destination/interests, fetches real (or Demo) places and route,
    and returns structured places, route geometry, and a day-by-day itinerary.
    """
    settings = get_settings()
    provider = get_maps_provider()
    ctx = parse_natural_language_request(
        payload.query,
        existing_context={
            k: v
            for k, v in {
                "origin": payload.origin,
                "destination": payload.destination,
                "duration_days": payload.duration_days,
                "travelers": payload.travelers,
                "budget": payload.budget,
            }.items()
            if v is not None
        },
        user_preferences=_get_user_prefs_dict(current_user),
        apply_defaults=True,
    )

    destination = ctx.get("destination") or payload.query.strip()
    origin = ctx.get("origin") or "Bengaluru"
    ctx["destination"] = destination
    ctx["origin"] = origin

    places = await provider.search_places(query=destination, limit=10)
    route = await provider.compute_route(origin=origin, destination=destination, travel_mode="DRIVE")
    chat_res = await handle_ai_chat(
        message=payload.query,
        user_id=str(current_user.id) if current_user else "guest_demo",
        existing_context=ctx,
        user_preferences=_get_user_prefs_dict(current_user),
    )

    return TravelSearchResponse(
        query=payload.query,
        mode="live" if (settings.is_maps_live or settings.is_ai_live) else "demo",
        maps_provider="live_google_maps" if settings.is_maps_live else "demo_maps",
        ai_provider=chat_res.ai_provider,
        extracted_request=chat_res.extracted_request or ctx,
        places=[p.model_dump() for p in places],
        route=route.model_dump(),
        trip_plan=chat_res.trip_plan,
        reply=chat_res.reply,
        data_disclaimer=chat_res.data_disclaimer,
    )
