import logging
import time
import uuid
from typing import Any, Dict, List, Optional

from app.agents.adk_travel_agent import ADKTravelPlannerEngine
from app.agents.demo_ai_agent import (
    apply_planning_defaults,
    build_trip_plan_from_context,
    default_workflow_steps,
    handle_non_itinerary_query,
    is_modification_request,
    parse_natural_language_request,
    refine_trip_plan,
)
from app.core.config import get_settings
from app.schemas.ai import AIChatResponse, BudgetAssumptions
from app.services.budget_service import calculate_trip_budget
from app.services.maps_provider import DemoMapsProvider, get_maps_provider

logger = logging.getLogger(__name__)

# Avoid stalling on repeated 403/401 Gemini calls for the same unprivileged key
_GEMINI_FAILURE_CACHE: Dict[str, Any] = {"key": "", "until": 0.0, "reason": ""}

# Server-side session memory for guest or active chat sessions (scoped by user_id:session_id)
_SESSION_MEMORY: Dict[str, Dict[str, Any]] = {}


def clear_session_memory(user_id: str, session_id: Optional[str] = None) -> None:
    if session_id:
        _SESSION_MEMORY.pop(f"{user_id}:{session_id}", None)


async def handle_ai_chat(
    message: str,
    user_id: str,
    session_id: Optional[str] = None,
    history: Optional[List[Dict[str, str]]] = None,
    existing_context: Optional[Dict[str, Any]] = None,
    current_plan: Optional[Dict[str, Any]] = None,
    user_preferences: Optional[Dict[str, Any]] = None,
    assumptions: Optional[BudgetAssumptions] = None,
    plan_ready_from_form: bool = False,
) -> AIChatResponse:
    settings = get_settings()
    maps_provider = get_maps_provider()
    is_live_ai = settings.is_ai_live
    is_live_maps = settings.is_maps_live
    mode = "live" if (is_live_ai and is_live_maps) else "demo"
    maps_label = "live_google_maps" if is_live_maps else "demo_maps"

    effective_sid = (session_id or "").strip() or uuid.uuid4().hex[:16]
    mem_key = f"{user_id}:{effective_sid}"
    mem_entry = _SESSION_MEMORY.get(mem_key, {})

    merged_context: Dict[str, Any] = {}
    merged_context.update(mem_entry.get("trip_context") or {})
    if existing_context:
        merged_context.update({k: v for k, v in existing_context.items() if v is not None})

    active_plan = current_plan or mem_entry.get("current_plan")
    merged_history = list(history or mem_entry.get("history") or [])

    # Replay past history into context if explicit context wasn't supplied
    if not merged_context and merged_history:
        for past in merged_history:
            if past.get("role") == "user":
                merged_context = parse_natural_language_request(
                    past["content"],
                    existing_context=merged_context,
                    user_preferences=user_preferences,
                    apply_defaults=False,
                )

    def _save_session(resp: AIChatResponse) -> AIChatResponse:
        resp.session_id = effective_sid
        updated_hist = (merged_history + [
            {"role": "user", "content": message},
            {"role": "assistant", "content": resp.reply},
        ])[-20:]
        _SESSION_MEMORY[mem_key] = {
            "trip_context": resp.extracted_request or {},
            "current_plan": resp.trip_plan,
            "history": updated_hist,
            "updated_at": time.time(),
        }
        return resp

    # Attempt Google ADK live agent when Gemini credentials are configured & not in cooldown
    gemini_fallback_reason = ""
    gemini_key = settings.effective_gemini_key
    now = time.time()
    in_cooldown = (
        _GEMINI_FAILURE_CACHE["key"] == gemini_key and now < _GEMINI_FAILURE_CACHE["until"]
    )
    if is_live_ai and not in_cooldown:
        try:
            engine = ADKTravelPlannerEngine(maps_provider=maps_provider)
            adk_result = await engine.run_travel_planner(
                user_message=message,
                user_id=user_id,
                session_id=effective_sid,
                history=merged_history,
                session_context=merged_context,
                current_plan=active_plan,
            )
            trip_plan = adk_result.get("trip_plan")
            if trip_plan:
                route_km = float(trip_plan.get("route_summary", {}).get("round_trip_distance_km", 480.0))
                bd = calculate_trip_budget(
                    round_trip_distance_km=route_km,
                    duration_days=int(trip_plan.get("duration_days", 3)),
                    travelers=int(trip_plan.get("travelers", 2)),
                    user_budget=float(trip_plan.get("total_budget", 10000.0)),
                    days_data=trip_plan.get("days", []),
                    assumptions=assumptions,
                    travel_mode=trip_plan.get("travel_mode", "Car"),
                ).model_dump()
                trip_plan["budget_breakdown"] = bd
                trip_plan["estimated_cost"] = bd["total_estimated"]
                trip_plan.setdefault("data_source", maps_label)

            return _save_session(
                AIChatResponse(
                    reply=adk_result.get("reply", "How can I help with your travel plans?"),
                    needs_clarification=bool(adk_result.get("needs_clarification", False)),
                    missing_fields=adk_result.get("missing_fields", []),
                    extracted_request=adk_result.get("extracted_request", merged_context),
                    trip_plan=trip_plan,
                    places=adk_result.get("places", []),
                    workflow_steps=default_workflow_steps("live") if trip_plan else [],
                    mode=mode,
                    ai_provider=f"google_adk ({settings.GEMINI_MODEL})",
                    maps_provider=maps_label,
                    data_disclaimer=(
                        "Powered by Google ADK & Gemini. Live Google Maps data used where enabled; budget figures are transparent estimates."
                        if is_live_maps
                        else "Powered by Google ADK & Gemini with Demo Maps dataset (GOOGLE_MAPS_API_KEY not configured)."
                    ),
                )
            )
        except Exception as exc:
            logger.warning("Live ADK execution failed (%s); falling back to structured planner.", exc)
            err_str = str(exc)
            if "403" in err_str or "PERMISSION_DENIED" in err_str or "API_KEY_INVALID" in err_str:
                gemini_fallback_reason = (
                    "Gemini ADK paused (403 PERMISSION_DENIED on generativelanguage.googleapis.com); "
                    "using Smart Structured Assistant with Live Google Maps."
                )
                _GEMINI_FAILURE_CACHE.update(
                    {"key": gemini_key, "until": now + 120.0, "reason": gemini_fallback_reason}
                )
            if settings.APP_MODE.lower() == "live":
                raise
    elif is_live_ai and in_cooldown:
        gemini_fallback_reason = _GEMINI_FAILURE_CACHE["reason"]

    # 1. Contextual refinement of an existing itinerary
    if active_plan and is_modification_request(message, has_existing_plan=True):
        updated_plan, reply = await refine_trip_plan(
            instruction=message,
            current_plan=active_plan,
            maps_provider=maps_provider,
            assumptions=assumptions,
        )
        extracted = {
            "origin": updated_plan.get("origin"),
            "destination": updated_plan.get("destination"),
            "duration_days": updated_plan.get("duration_days"),
            "travelers": updated_plan.get("travelers"),
            "budget": updated_plan.get("total_budget"),
            "travel_mode": updated_plan.get("travel_mode"),
            "interests": updated_plan.get("interests"),
        }
        return _save_session(
            AIChatResponse(
                reply=reply,
                needs_clarification=False,
                missing_fields=[],
                extracted_request=extracted,
                trip_plan=updated_plan,
                workflow_steps=default_workflow_steps("live" if is_live_maps else "demo"),
                mode="live" if is_live_maps else "demo",
                ai_provider="demo_orchestrator",
                maps_provider=maps_label,
                data_disclaimer=(
                    gemini_fallback_reason
                    or (
                        "Live Google Places API (New) and Routes API used; itinerary refinement powered by Smart Structured Planner."
                        if is_live_maps
                        else "DEMO MODE: Sample destinations, coordinates, and estimated budgets are shown for demonstration."
                    )
                ),
            )
        )

    # 2. Non-itinerary conversational requests (skip if triggered from the Travel Details Form)
    if not plan_ready_from_form:
        non_trip = await handle_non_itinerary_query(
            message=message,
            maps_provider=maps_provider,
            current_plan=active_plan,
            existing_context=merged_context,
        )
        if non_trip is not None:
            return _save_session(
                AIChatResponse(
                    reply=non_trip["reply"],
                    needs_clarification=non_trip["needs_clarification"],
                    missing_fields=non_trip["missing_fields"],
                    extracted_request=merged_context,
                    trip_plan=non_trip.get("trip_plan"),
                    places=non_trip.get("places", []),
                    workflow_steps=[],
                    mode="live" if is_live_maps else "demo",
                    ai_provider="demo_orchestrator",
                    maps_provider=maps_label,
                    data_disclaimer=gemini_fallback_reason or (
                        "Live Google Maps active; conversational response powered by Smart Assistant."
                        if is_live_maps
                        else "DEMO MODE: Conversational discovery using curated sample data."
                    ),
                )
            )

    # 3. Conversational Trip Planning Extraction (no blind defaults!)
    extracted = (
        dict(merged_context)
        if plan_ready_from_form
        else parse_natural_language_request(
            message=message,
            existing_context=merged_context,
            user_preferences=user_preferences,
            apply_defaults=False,
        )
    )
    extracted["planning_active"] = True

    # Ask ONE focused follow-up question at a time for genuinely missing essentials
    if not extracted.get("destination"):
        extracted["awaiting_field"] = "destination"
        dur_hint = f" for your {extracted['duration_days']}-day trip" if extracted.get("duration_days") else ""
        bud_hint = f" under ₹{extracted['budget']:,.0f}" if extracted.get("budget") else ""
        return _save_session(
            AIChatResponse(
                reply=f"I'd love to plan that{dur_hint}{bud_hint}! Where would you like to visit?",
                needs_clarification=True,
                missing_fields=["destination"],
                extracted_request=extracted,
                trip_plan=active_plan,
                workflow_steps=[],
                mode="live" if is_live_maps else "demo",
                ai_provider="demo_orchestrator",
                maps_provider=maps_label,
                data_disclaimer=gemini_fallback_reason or "Tell me your destination to continue planning.",
            )
        )

    if not extracted.get("duration_days"):
        extracted["awaiting_field"] = "duration_days"
        return _save_session(
            AIChatResponse(
                reply=f"Great choice! How many days are you planning for your trip to {extracted['destination']}?",
                needs_clarification=True,
                missing_fields=["duration_days"],
                extracted_request=extracted,
                trip_plan=active_plan,
                workflow_steps=[],
                mode="live" if is_live_maps else "demo",
                ai_provider="demo_orchestrator",
                maps_provider=maps_label,
                data_disclaimer=gemini_fallback_reason or "Share your trip duration (e.g., 3 days).",
            )
        )

    if not extracted.get("origin"):
        extracted["awaiting_field"] = "origin"
        return _save_session(
            AIChatResponse(
                reply=f"Got it — {extracted['duration_days']} days in {extracted['destination']}. Where will you be starting from?",
                needs_clarification=True,
                missing_fields=["origin"],
                extracted_request=extracted,
                trip_plan=active_plan,
                workflow_steps=[],
                mode="live" if is_live_maps else "demo",
                ai_provider="demo_orchestrator",
                maps_provider=maps_label,
                data_disclaimer=gemini_fallback_reason or "Share your starting city (e.g., Bengaluru).",
            )
        )

    # All essentials (destination, duration_days, origin) are gathered!
    extracted.pop("awaiting_field", None)
    extracted.pop("planning_active", None)
    final_ctx = apply_planning_defaults(extracted, user_preferences=user_preferences)

    plan = await build_trip_plan_from_context(
        ctx=final_ctx,
        maps_provider=maps_provider if isinstance(maps_provider, DemoMapsProvider) or is_live_maps else DemoMapsProvider(),
        assumptions=assumptions,
        mode="live" if is_live_maps else "demo",
        ai_provider="demo_orchestrator",
    )

    bd = plan["budget_breakdown"]
    budget_note = (
        f"Estimated cost (₹{bd['total_estimated']:,.0f}) exceeds your ₹{bd['user_budget']:,.0f} target by ₹{abs(bd['budget_remaining']):,.0f}. Ask me to 'reduce my budget' if needed."
        if bd["exceeds_budget"]
        else f"Estimated cost is ₹{bd['total_estimated']:,.0f} (₹{bd['per_person']:,.0f}/person), within your ₹{bd['user_budget']:,.0f} target."
    )

    if plan_ready_from_form:
        group_desc = str(final_ctx.get("travel_group") or "GROUP").lower()
        t_count = plan["travelers"]
        group_phrase = (
            "solo"
            if group_desc == "solo"
            else f"as a couple ({t_count})"
            if group_desc == "couple"
            else f"with {t_count} {group_desc}"
        )
        interests_str = ", ".join(plan["interests"][:4])
        budget_intro = (
            f"Your {'per-person' if str(final_ctx.get('budget_type')).upper() == 'PER_PERSON' else 'total'} budget is ₹{float(final_ctx.get('budget')):,.0f}"
            if final_ctx.get("budget")
            else "Using an estimated mid-range budget"
        )
        warn_note = (
            f" Note: {plan['route_summary']['warnings'][0]}"
            if plan.get("route_summary", {}).get("warnings")
            else ""
        )
        reply = (
            f"Great! You're planning a {plan['duration_days']}-day {plan['travel_mode'].lower()} trip "
            f"from {plan['origin']} to {plan['destination']} {group_phrase}. {budget_intro}, "
            f"and you enjoy {interests_str}.\n\n"
            f"Here is your organized journey ({plan['route_summary']['one_way_distance_km']} km, "
            f"~{plan['route_summary']['one_way_duration_text']}): {budget_note}{warn_note}"
        )
    else:
        reply = (
            f"I've planned a {plan['duration_days']}-day {plan['travel_mode'].lower()} trip from {plan['origin']} to {plan['destination']} "
            f"for {plan['travelers']} travelers ({plan['route_summary']['one_way_distance_km']} km one-way, ~{plan['route_summary']['one_way_duration_text']}). "
            f"{budget_note}"
        )

    return _save_session(
        AIChatResponse(
            reply=reply,
            needs_clarification=False,
            missing_fields=[],
            extracted_request=final_ctx,
            trip_plan=plan,
            workflow_steps=default_workflow_steps("live" if is_live_maps else "demo"),
            mode="live" if is_live_maps else "demo",
            ai_provider="demo_orchestrator",
            maps_provider=maps_label,
            data_disclaimer=(
                gemini_fallback_reason
                or (
                    "Live Google Places API (New) and Routes API data used for places & distances; Smart Structured Planner assembled itinerary."
                    if is_live_maps
                    else "DEMO MODE: Sample destinations, coordinates, routes, and estimated budgets are clearly labeled as demo data."
                )
            ),
        )
    )
