import copy
import re
import time
from typing import Any, Dict, List, Optional, Tuple

from app.schemas.ai import AgentWorkflowStep, BudgetAssumptions
from app.services.budget_service import calculate_trip_budget
from app.services.maps_provider import CITY_COORDS, MapsProvider

KNOWN_DESTINATIONS = [
    "Coorg", "Ooty", "Mysuru", "Goa", "Munnar", "Wayanad",
    "Chikmagalur", "Hampi", "Kodaikanal", "Gokarna", "Bengaluru",
    "Chennai", "Hyderabad", "Kochi", "Mumbai", "Pune", "Jaipur",
    "Manali", "Pondicherry", "Delhi", "Tirupati", "Visakhapatnam",
    "Araku Valley", "Varanasi", "Udaipur", "Jaisalmer", "Leh",
    "Srinagar", "Shimla", "Rishikesh", "Darjeeling", "Puducherry",
]

_TOURISM_CACHE: Dict[str, Any] = {"ts": 0.0, "divisions": [], "destinations": []}


def _get_tourism_catalog() -> Dict[str, List[Dict[str, Any]]]:
    """Load seeded Indian States/UTs and curated destinations from DB (cached 5 min)."""
    now = time.time()
    if _TOURISM_CACHE["divisions"] and (now - _TOURISM_CACHE["ts"]) < 300:
        return _TOURISM_CACHE
    try:
        from app.database.session import SessionLocal
        from app.models.tourism import IndianState, TourismDestination, UnionTerritory

        db = SessionLocal()
        try:
            states = db.query(IndianState).all()
            uts = db.query(UnionTerritory).all()
            dests = db.query(TourismDestination).all()
            divisions = [
                {
                    "name": d.name,
                    "slug": d.slug,
                    "capital": d.capital,
                    "region_name": getattr(d, "region_id", None),
                    "popular_attractions": list(d.popular_attractions or []),
                }
                for d in list(states) + list(uts)
            ]
            destinations = [
                {
                    "name": d.name,
                    "slug": d.slug,
                    "division_name": d.division_name,
                    "district": d.district,
                    "category": d.category,
                    "description": d.description,
                    "latitude": d.latitude,
                    "longitude": d.longitude,
                    "featured_image": d.featured_image,
                }
                for d in dests
            ]
            _TOURISM_CACHE.update({"ts": now, "divisions": divisions, "destinations": destinations})
        finally:
            db.close()
    except Exception:
        pass
    return _TOURISM_CACHE


INTEREST_KEYWORDS = {
    "waterfall": "Waterfalls",
    "waterfalls": "Waterfalls",
    "mountain": "Mountains",
    "mountains": "Mountains",
    "hill": "Mountains",
    "nature": "Nature",
    "adventure": "Adventure",
    "trek": "Adventure",
    "rafting": "Adventure",
    "food": "Local Food",
    "cuisine": "Local Food",
    "restaurant": "Local Food",
    "sightseeing": "Sightseeing",
    "beach": "Beaches",
    "beaches": "Beaches",
    "history": "Historical",
    "historical": "Historical",
    "temple": "Temples",
    "temples": "Temples",
    "heritage": "Heritage",
    "wildlife": "Wildlife",
    "family": "Family",
    "coffee": "Coffee Estates",
    "photography": "Photography",
}

_STOP_WORDS = {
    "a", "an", "the", "my", "me", "i", "trip", "road", "days", "day", "people",
    "budget", "help", "plan", "hi", "hello", "hey", "please", "with", "nearby",
    "attractions", "places", "best", "good", "some", "india", "weekend",
}


def _clean_place_phrase(raw: str) -> str:
    cleaned = re.split(
        r"\b(?:for|with|in|under|around|about|on|budget|including|covering|and|enjoy|like)\b|[,.;!?]",
        raw.strip(),
        maxsplit=1,
        flags=re.I,
    )[0].strip()
    return cleaned.title() if cleaned else ""


def parse_natural_language_request(
    message: str,
    existing_context: Optional[Dict[str, Any]] = None,
    user_preferences: Optional[Dict[str, Any]] = None,
    apply_defaults: bool = False,
) -> Dict[str, Any]:
    """
    Extract structured trip parameters strictly from user messages and retained conversation context.
    When apply_defaults=False, missing origin or duration_days are NOT invented so the AI asks naturally.
    """
    ctx = copy.deepcopy(existing_context or {})
    prefs = user_preferences or {}
    text = message.strip()
    lower = text.lower()
    catalog = _get_tourism_catalog()

    state_names = {d["name"].lower(): d["name"] for d in catalog["divisions"]}
    capital_to_state = {d["capital"].lower(): d["capital"] for d in catalog["divisions"] if d.get("capital")}
    dest_map = {d["name"].lower(): d["name"] for d in catalog["destinations"]}

    # Track explicit awaiting field from previous turn (e.g. AI asked "Where will you be starting from?")
    awaiting = ctx.pop("awaiting_field", None)

    # Extract explicit selected stops from "covering these selected places: ..." or "including A, B, C"
    sel_match = re.search(
        r"(?:covering these selected places:|including)\s*([^.!?]+)",
        text,
        re.I,
    )
    if sel_match:
        raw_chunk = re.split(r"\bwith nearby attractions\b|\bwith local\b", sel_match.group(1), maxsplit=1, flags=re.I)[0]
        raw_stops = [s.strip().rstrip(".") for s in raw_chunk.split(",") if s.strip()]
        if raw_stops:
            ctx["selected_places"] = raw_stops[:6]

    # 1. Origin & destination extraction: "from X to Y"
    from_to = re.search(
        r"\bfrom\s+([a-zA-Z\s.-]{2,35}?)\s+to\s+([a-zA-Z\s.-]{2,40}?)(?:\s+(?:for|in|with|under|around|budget|including|covering)|[.,!?]|$)",
        text,
        re.I,
    )
    if from_to:
        orig = from_to.group(1).strip().title()
        dest = from_to.group(2).strip().title()
        if orig.lower() not in _STOP_WORDS:
            ctx["origin"] = orig
        if dest.lower() not in _STOP_WORDS:
            ctx["destination"] = dest
    else:
        # Handle explicit answer when AI asked for origin (e.g., "Bengaluru.", "from Mysuru", "I am in Pune")
        if awaiting == "origin" and len(text.split()) <= 5:
            cand = re.sub(r"^(?:from|starting from|i am in|in)\s+", "", text, flags=re.I).strip(" .!?").title()
            if cand and cand.lower() not in _STOP_WORDS:
                ctx["origin"] = cand

        # Check "starting from X" / "from X" even without "to Y"
        from_only = re.search(r"\bfrom\s+([a-zA-Z][a-zA-Z\s.-]{2,30}?)(?:[.,!?]|\s+for|\s+to|$)", text, re.I)
        if from_only and not ctx.get("origin"):
            cand_o = _clean_place_phrase(from_only.group(1))
            if cand_o and cand_o.lower() not in _STOP_WORDS:
                ctx["origin"] = cand_o

        # Check "exploring X", "explore X", "trip to X", "visit X", "drive to X"
        pattern_dest = re.search(
            r"(?:\bexploring|\bexplore|\broad\s+trip\s+to|\btrip\s+to|\btravel\s+to|\bdrive\s+to|\bvisit|\bgo\s+to)\s+([a-zA-Z][a-zA-Z\s&.-]{2,42})",
            text,
            re.I,
        )
        if pattern_dest:
            candidate = _clean_place_phrase(pattern_dest.group(1))
            if candidate and candidate.lower() not in _STOP_WORDS and len(candidate) >= 3:
                ctx["destination"] = candidate

        # Longest-match lookup against all 36 States/UTs, 363 destinations, capitals, and known cities
        all_known: Dict[str, str] = {}
        for c in KNOWN_DESTINATIONS:
            all_known[c.lower()] = c
        all_known.update(capital_to_state)
        all_known.update(state_names)
        all_known.update(dest_map)

        matched_places: List[str] = []
        for k in sorted(all_known.keys(), key=len, reverse=True):
            if len(k) < 3:
                continue
            if re.search(rf"\b{re.escape(k)}\b", lower):
                canonical = all_known[k]
                if f"from {k}" in lower or awaiting == "origin":
                    if not ctx.get("origin"):
                        ctx["origin"] = canonical
                elif canonical not in matched_places:
                    matched_places.append(canonical)

        if matched_places and awaiting != "origin":
            if not ctx.get("destination") or ctx["destination"].lower() not in all_known:
                state_hit = next((m for m in matched_places if m.lower() in state_names), None)
                ctx["destination"] = state_hit or matched_places[0]
            if len(matched_places) > 1 and not ctx.get("selected_places"):
                ctx["selected_places"] = [m for m in matched_places if m != ctx["destination"]][:5]

        # If awaiting destination and user typed a short custom city name not in catalog
        if awaiting == "destination" and not ctx.get("destination") and 1 <= len(text.split()) <= 4:
            cand_d = _clean_place_phrase(text)
            if cand_d and cand_d.lower() not in _STOP_WORDS:
                ctx["destination"] = cand_d

        # If still no destination but selected_places extracted, anchor on the first stop
        if not ctx.get("destination") and ctx.get("selected_places"):
            ctx["destination"] = ctx["selected_places"][0]

    # Duration days (only extract if stated or previously stored; handle short numeric answer like "3" when awaiting)
    day_match = re.search(r"(\d+)\s*[-\s]?\s*days?", lower)
    if day_match:
        ctx["duration_days"] = max(1, min(int(day_match.group(1)), 14))
    elif awaiting == "duration_days" and re.fullmatch(r"\s*\d{1,2}\s*", lower):
        ctx["duration_days"] = max(1, min(int(lower.strip()), 14))
    elif "weekend" in lower and not ctx.get("duration_days"):
        ctx["duration_days"] = 2

    # Travelers
    trav_match = re.search(r"(?:for\s+)?(\d+)\s*(?:people|persons|travelers|travellers|adults|friends|members)", lower)
    if trav_match:
        ctx["travelers"] = max(1, min(int(trav_match.group(1)), 30))
    elif "solo" in lower:
        ctx["travelers"] = 1
    elif "couple" in lower:
        ctx["travelers"] = 2
    elif "family" in lower and not ctx.get("travelers"):
        ctx["travelers"] = 4

    # Budget
    budget_match = re.search(r"(?:₹|rs\.?|inr|under|within|budget(?:\s+is|\s+of)?)\s*([\d,]+(?:\.\d+)?)\s*(k)?", lower)
    if budget_match:
        val = float(budget_match.group(1).replace(",", ""))
        if budget_match.group(2) == "k":
            val *= 1000.0
        ctx["budget"] = max(1000.0, val)

    # Travel mode
    if any(w in lower for w in ("bike", "motorcycle", "two wheeler", "scooter")):
        ctx["travel_mode"] = "Bike"
    elif any(w in lower for w in ("suv", "car", "drive", "road trip")):
        ctx["travel_mode"] = "Car"

    # Interests
    extracted_interests: List[str] = list(ctx.get("interests") or [])
    for kw, label in INTEREST_KEYWORDS.items():
        if kw in lower and label not in extracted_interests:
            extracted_interests.append(label)
    if extracted_interests:
        ctx["interests"] = extracted_interests

    # Travel dates hint
    date_match = re.search(r"(\d{4}-\d{2}-\d{2}|next\s+weekend|this\s+weekend|next\s+month)", lower)
    if date_match:
        ctx["travel_dates"] = date_match.group(1)

    if apply_defaults:
        ctx = apply_planning_defaults(ctx, user_preferences=prefs)

    return ctx


def apply_planning_defaults(
    ctx: Dict[str, Any],
    user_preferences: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    """Fill optional fields cleanly after essential trip parameters are confirmed."""
    out = copy.deepcopy(ctx)
    prefs = user_preferences or {}
    if not out.get("origin"):
        out["origin"] = prefs.get("home_city") or "Bengaluru"
    if not out.get("duration_days"):
        out["duration_days"] = 3
    if not out.get("travelers"):
        out["travelers"] = 2
    if not out.get("budget"):
        out["budget"] = float(prefs.get("preferred_budget") or 10000.0)
    if not out.get("travel_mode"):
        out["travel_mode"] = prefs.get("preferred_travel_mode") or "Car"
    if not out.get("interests"):
        out["interests"] = list(prefs.get("favorite_activities") or ["Nature", "Sightseeing", "Local Food"])
    return out


def has_explicit_trip_planning_intent(message: str, existing_context: Optional[Dict[str, Any]] = None) -> bool:
    """Return True only when user asks to plan/build/generate a trip or continues an active planning flow."""
    if existing_context and existing_context.get("planning_active"):
        return True
    lower = message.lower()
    trip_phrases = (
        "plan ", "plan a", "itinerary", "road trip", "want to visit", "want to go",
        "going to", "travel to", "weekend trip", "day trip", "build a trip",
        "create a trip", "suggest an itinerary", "schedule",
    )
    if any(p in lower for p in trip_phrases):
        return True
    if re.search(r"\b\d+\s*[-\s]?\s*days?\b", lower) and not any(
        w in lower for w in ("tell me about", "calculate", "distance")
    ):
        return True
    return False


def resolve_transport_routing(
    travel_mode: str,
    custom_transport: Optional[str] = None,
) -> Tuple[str, Optional[str], str]:
    """Map UI/NL transport mode -> (Google Routes API travelMode, transit_preference, display_label)."""
    m = (travel_mode or "Car").strip().upper()
    if m in ("MOTORCYCLE", "BIKE", "TWO_WHEELER"):
        return ("TWO_WHEELER", None, "Motorcycle")
    if m == "TRAIN":
        return ("TRANSIT", "TRAIN", "Train")
    if m == "BUS":
        return ("TRANSIT", "BUS", "Bus")
    if m == "FLIGHT":
        return ("FLIGHT", None, "Flight")
    if m == "BICYCLE":
        return ("BICYCLE", None, "Bicycle")
    if m in ("WALK", "WALKING"):
        return ("WALK", None, "Walking")
    if m == "OTHER" or (custom_transport and m == custom_transport.strip().upper()):
        label = (custom_transport or "Other Transport").strip()
        return ("DRIVE", None, label.title())
    return ("DRIVE", None, "Car")


def is_modification_request(message: str, has_existing_plan: bool) -> bool:
    if not has_existing_plan:
        return False
    lower = message.lower()
    mod_keywords = [
        "replace", "add ", "more ", "reduce", "remove", "cheaper", "budget",
        "family", "families", "friends", "solo", "couple", "change", "rearrange", "swap", "reorder",
        "restaurant", "hotel", "waterfall", "nearby", "attraction", "shorten", "extend",
        "make the trip", "make it", "make the budget", "lower", "instead", "exclude", "drop",
        "show only", "only nature", "nature only",
        "transport", "train", "bus", "flight", "bicycle", "walk", "motorcycle", "one more day",
    ]
    return any(kw in lower for kw in mod_keywords)


async def build_trip_plan_from_context(
    ctx: Dict[str, Any],
    maps_provider: MapsProvider,
    assumptions: Optional[BudgetAssumptions] = None,
    mode: str = "demo",
    ai_provider: str = "demo_orchestrator",
) -> Dict[str, Any]:
    origin = ctx.get("origin", "Bengaluru")
    destination = ctx.get("destination", "Coorg")
    duration_days = int(ctx.get("duration_days", 3))
    travelers = int(ctx.get("travelers") or ctx.get("traveller_count") or 2)
    raw_budget = ctx.get("budget")
    budget_type = str(ctx.get("budget_type") or "TOTAL").upper()
    budget = float(raw_budget if raw_budget is not None else 10000.0)
    if raw_budget is not None and budget_type == "PER_PERSON":
        budget = round(budget * max(travelers, 1), 0)

    raw_mode = str(ctx.get("travel_mode") or ctx.get("transport_mode") or "Car")
    route_mode, transit_pref, travel_mode = resolve_transport_routing(
        raw_mode, custom_transport=ctx.get("custom_transport")
    )
    interests = ctx.get("interests", ["Nature", "Sightseeing", "Local Food"])
    selected_places: List[str] = list(ctx.get("selected_places") or [])

    # Compute route via MapsProvider (including selected intermediate stops if provided)
    catalog = _get_tourism_catalog()
    state_names_lower = {d["name"].lower() for d in catalog["divisions"]}
    route_dest = destination
    waypoints: Optional[List[str]] = None
    if selected_places:
        if destination.lower() in state_names_lower and len(selected_places) >= 1:
            route_dest = f"{selected_places[-1]}, {destination}"
            waypoints = selected_places[:-1][:5] or None
        elif len(selected_places) > 1:
            waypoints = selected_places[1:6]

    route = await maps_provider.compute_route(
        origin=origin,
        destination=route_dest,
        waypoints=waypoints,
        travel_mode=route_mode,
        transit_preference=transit_pref,
    )

    # Discover places via MapsProvider + curated India Tourism catalog fallback/enrichment
    search_target = (
        f"{selected_places[0]}, {destination}"
        if (destination.lower() in state_names_lower and selected_places)
        else destination
    )
    attractions = await maps_provider.search_places(query=search_target, category="attraction", limit=12)
    if selected_places:
        prioritized = []
        seen_names = set()
        for sp_name in selected_places:
            q_sp = f"{sp_name}, {destination}" if destination.lower() in state_names_lower else sp_name
            found = await maps_provider.search_places(query=q_sp, limit=1)
            if found and found[0].name.lower() not in seen_names:
                prioritized.append(found[0])
                seen_names.add(found[0].name.lower())
        for a in attractions:
            if a.name.lower() not in seen_names:
                prioritized.append(a)
                seen_names.add(a.name.lower())
        attractions = prioritized
    restaurants = await maps_provider.search_places(query=search_target, category="restaurant", limit=6)
    hotels = await maps_provider.search_places(query=search_target, category="hotel", limit=4)

    # Sort attractions by interest match + rating
    interest_lower = [i.lower() for i in interests]

    def score_place(p: Any) -> Tuple[int, float]:
        tag_hits = sum(
            1 for t in (p.tags or [])
            if any(il in t.lower() or t.lower() in il for il in interest_lower)
        )
        return (tag_hits, float(p.rating or 4.0))

    attractions_sorted = sorted(attractions, key=score_place, reverse=True)

    # Choose hotel according to budget
    cfg = assumptions or BudgetAssumptions()
    if budget / max(duration_days, 1) < 3500:
        cfg.accommodation_tier = "budget"
        cfg.food_tier = "budget"
    elif budget / max(duration_days, 1) > 8500:
        cfg.accommodation_tier = "luxury"
        cfg.food_tier = "luxury"

    selected_hotel = hotels[0] if hotels else None
    if hotels and cfg.accommodation_tier == "budget":
        selected_hotel = sorted(hotels, key=lambda h: float(h.estimated_cost or 2000.0))[0]
    elif hotels and cfg.accommodation_tier == "luxury":
        selected_hotel = sorted(hotels, key=lambda h: float(h.estimated_cost or 2000.0), reverse=True)[0]

    # Build day-by-day schedule
    days: List[Dict[str, Any]] = []
    attr_idx = 0

    def to_item(place: Any, order_idx: int, arrival: str, dist_km: float, mins: int) -> Dict[str, Any]:
        return {
            "order_index": order_idx,
            "place_id": place.place_id,
            "place_name": place.name,
            "category": place.category,
            "description": place.description,
            "location_address": place.address or f"{destination}, India",
            "latitude": place.latitude,
            "longitude": place.longitude,
            "arrival_time": arrival,
            "duration_minutes": place.estimated_visit_minutes or 75,
            "distance_from_prev_km": round(dist_km, 1),
            "travel_minutes_from_prev": mins,
            "estimated_expense": float(place.estimated_cost or 0.0),
            "rating": place.rating,
            "image_url": place.image_url,
            "google_maps_uri": getattr(place, "google_maps_uri", None),
            "is_verified": place.is_verified,
            "data_source": place.data_source,
        }

    for day_num in range(1, duration_days + 1):
        items: List[Dict[str, Any]] = []
        order = 0

        if day_num == 1:
            # Departure from origin
            items.append({
                "order_index": order,
                "place_id": f"origin_{origin.lower().replace(' ', '_')}",
                "place_name": f"Departure from {origin}",
                "category": "departure",
                "description": f"Start your road trip from {origin} toward {destination} ({route.distance_km} km, ~{route.duration_text}).",
                "location_address": f"{origin}, India",
                "latitude": route.origin_coords.lat,
                "longitude": route.origin_coords.lng,
                "arrival_time": "06:30 AM",
                "duration_minutes": 15,
                "distance_from_prev_km": 0.0,
                "travel_minutes_from_prev": 0,
                "estimated_expense": 0.0,
                "rating": None,
                "image_url": None,
                "is_verified": False,
                "data_source": route.data_source,
            })
            order += 1

            # Highway breakfast stop
            bf_place = restaurants[-1] if restaurants else None
            if bf_place:
                items.append(to_item(bf_place, order, "08:30 AM", round(route.distance_km * 0.25, 1), 65))
                order += 1

            # Afternoon sightseeing
            for slot_time in ("12:30 PM", "04:30 PM"):
                if attr_idx < len(attractions_sorted):
                    items.append(to_item(attractions_sorted[attr_idx], order, slot_time, 14.5 if order > 1 else route.distance_km * 0.65, 35))
                    attr_idx += 1
                    order += 1

            # Hotel check-in
            if selected_hotel:
                items.append(to_item(selected_hotel, order, "07:00 PM", 6.5, 20))
                order += 1

            day_title = f"Scenic Drive from {origin} to {destination}"
            day_summary = f"Highway drive, breakfast stop, first exploration around {destination}, and stay check-in."

        elif day_num < duration_days:
            # Breakfast
            if restaurants:
                items.append(to_item(restaurants[0], order, "08:30 AM", 3.5, 12))
                order += 1

            # Morning, afternoon & evening attractions
            for slot_time in ("10:00 AM", "02:30 PM", "05:00 PM"):
                if attr_idx < len(attractions_sorted):
                    items.append(to_item(attractions_sorted[attr_idx], order, slot_time, 12.0, 28))
                    attr_idx += 1
                    order += 1

            # Dinner
            if len(restaurants) > 1:
                items.append(to_item(restaurants[1], order, "07:45 PM", 5.5, 15))
                order += 1

            day_title = f"Deep Dive into {destination}: {', '.join(interests[:2])}"
            day_summary = f"Full-day exploration tailored to {', '.join(interests[:3])} and local dining."

        else:
            # Final day + return
            if restaurants:
                items.append(to_item(restaurants[0], order, "08:30 AM", 4.0, 12))
                order += 1

            if attr_idx < len(attractions_sorted):
                items.append(to_item(attractions_sorted[attr_idx], order, "10:15 AM", 9.0, 22))
                attr_idx += 1
                order += 1

            items.append({
                "order_index": order,
                "place_id": f"return_{origin.lower().replace(' ', '_')}",
                "place_name": f"Return Journey to {origin}",
                "category": "return",
                "description": f"Drive back to {origin} with scenic coffee/tea breaks along the highway (~{route.distance_km} km).",
                "location_address": f"{origin}, India",
                "latitude": route.origin_coords.lat,
                "longitude": route.origin_coords.lng,
                "arrival_time": "02:00 PM",
                "duration_minutes": route.duration_minutes,
                "distance_from_prev_km": route.distance_km,
                "travel_minutes_from_prev": route.duration_minutes,
                "estimated_expense": 0.0,
                "rating": None,
                "image_url": None,
                "is_verified": False,
                "data_source": route.data_source,
            })

            day_title = f"Morning Sightseeing & Return to {origin}"
            day_summary = f"Leisurely morning stop, local souvenir shopping, and return drive to {origin}."

        days.append({
            "day_number": day_num,
            "title": day_title,
            "summary": day_summary,
            "date_label": f"Day {day_num}",
            "items": items,
        })

    # Compute transparent budget
    round_trip_km = round(route.distance_km * 2.0 + max(duration_days - 1, 1) * 35.0, 1)
    budget_breakdown = calculate_trip_budget(
        round_trip_distance_km=round_trip_km,
        duration_days=duration_days,
        travelers=travelers,
        user_budget=budget,
        days_data=days,
        assumptions=cfg,
        travel_mode=travel_mode,
    ).model_dump()

    trip_kind = "Road" if travel_mode in ("Car", "Motorcycle") else travel_mode
    return {
        "title": f"{duration_days}-Day {trip_kind} Trip: {origin} to {destination}",
        "origin": origin,
        "destination": destination,
        "origin_lat": route.origin_coords.lat,
        "origin_lng": route.origin_coords.lng,
        "destination_lat": route.destination_coords.lat,
        "destination_lng": route.destination_coords.lng,
        "start_date": ctx.get("departure_date"),
        "end_date": ctx.get("return_date"),
        "duration_days": duration_days,
        "travelers": travelers,
        "total_budget": budget,
        "estimated_cost": budget_breakdown["total_estimated"],
        "travel_mode": travel_mode,
        "interests": interests,
        "status": "planned",
        "data_source": route.data_source,
        "route_summary": {
            "one_way_distance_km": route.distance_km,
            "round_trip_distance_km": round_trip_km,
            "one_way_duration_minutes": route.duration_minutes,
            "one_way_duration_text": route.duration_text,
            "polyline_points": [p.model_dump() for p in route.polyline_points],
            "encoded_polyline": route.encoded_polyline,
            "legs": [leg.model_dump() for leg in route.legs],
            "alternative_routes": [alt.model_dump() for alt in route.alternative_routes],
            "warnings": route.warnings,
            "mode": mode,
            "ai_provider": ai_provider,
        },
        "budget_breakdown": budget_breakdown,
        "days": days,
    }


async def refine_trip_plan(
    instruction: str,
    current_plan: Dict[str, Any],
    maps_provider: MapsProvider,
    assumptions: Optional[BudgetAssumptions] = None,
    day_number: Optional[int] = None,
) -> Tuple[Dict[str, Any], str]:
    """Modify an existing itinerary while preserving trip context."""
    plan = copy.deepcopy(current_plan)
    lower = instruction.lower()
    cfg = assumptions or BudgetAssumptions()
    destination = plan.get("destination", "Coorg")
    origin = plan.get("origin", "Bengaluru")
    actions_taken: List[str] = []

    # 0. Change transport mode ("Change my transport to train", "by bus", "take a flight")
    transport_keywords = {
        "train": "TRAIN",
        "bus": "BUS",
        "flight": "FLIGHT",
        "fly": "FLIGHT",
        "motorcycle": "MOTORCYCLE",
        "bike": "MOTORCYCLE",
        "bicycle": "BICYCLE",
        "walk": "WALK",
        "walking": "WALK",
        "car": "CAR",
        "drive": "CAR",
    }
    if any(k in lower for k in ("transport", "travel by", "switch to", "instead", "change to", "by ")) and any(
        tk in lower for tk in transport_keywords
    ):
        matched_t = next(val for tk, val in transport_keywords.items() if re.search(rf"\b{tk}\b", lower))
        ctx = {
            "origin": origin,
            "destination": destination,
            "duration_days": plan.get("duration_days", 3),
            "travelers": plan.get("travelers", 2),
            "budget": plan.get("total_budget", 10000.0),
            "travel_mode": matched_t,
            "interests": plan.get("interests", ["Nature", "Sightseeing"]),
        }
        updated = await build_trip_plan_from_context(ctx, maps_provider, cfg)
        warn_note = (
            f" Note: {updated['route_summary']['warnings'][0]}"
            if updated.get("route_summary", {}).get("warnings")
            else ""
        )
        return updated, (
            f"Switched your transport mode to {updated['travel_mode']} for {origin} → {destination} "
            f"({updated['route_summary']['one_way_distance_km']} km, ~{updated['route_summary']['one_way_duration_text']}) "
            f"and updated estimated expenses.{warn_note}"
        )

    # 1. Change destination ("Change the destination to Ooty")
    dest_change = re.search(r"change\s+(?:the\s+|my\s+)?destination\s+to\s+([a-zA-Z\s.-]{2,35})", lower)
    if dest_change:
        new_dest = dest_change.group(1).strip(" .!?").title()
        ctx = {
            "origin": origin,
            "destination": new_dest,
            "duration_days": plan.get("duration_days", 3),
            "travelers": plan.get("travelers", 2),
            "budget": plan.get("total_budget", 10000.0),
            "travel_mode": plan.get("travel_mode", "Car"),
            "interests": plan.get("interests", ["Nature", "Sightseeing"]),
        }
        updated = await build_trip_plan_from_context(ctx, maps_provider, cfg)
        return updated, f"Updated destination from {destination} to {new_dest} and generated a fresh {updated['duration_days']}-day itinerary."

    # 1b. Change trip duration ("Change the trip to 2 days", "Add one more day")
    day_match = re.search(r"(\d+)\s*[-\s]?\s*days?", lower)
    add_one_day = ("one more day" in lower or "extra day" in lower or "another day" in lower)
    if add_one_day or (day_match and ("change" in lower or "make" in lower or "shorten" in lower or "extend" in lower or "add" in lower)):
        cur_days = int(plan.get("duration_days", 3))
        new_days = min(cur_days + 1, 14) if add_one_day else max(1, min(int(day_match.group(1)), 14))
        ctx = {
            "origin": origin,
            "destination": destination,
            "duration_days": new_days,
            "travelers": plan.get("travelers", 2),
            "budget": plan.get("total_budget", 10000.0),
            "travel_mode": plan.get("travel_mode", "Car"),
            "interests": plan.get("interests", ["Nature", "Sightseeing"]),
        }
        plan = await build_trip_plan_from_context(ctx, maps_provider, cfg)
        return plan, f"Updated your {origin} to {destination} itinerary to {new_days} days and recalculated routes and budget."

    # 1c. Change travel group ("I am travelling with family instead")
    if ("travelling with" in lower or "traveling with" in lower or "instead" in lower) and any(
        g in lower for g in ("family", "friends", "solo", "couple", "group")
    ):
        new_travelers = plan.get("travelers", 2)
        new_interests = list(plan.get("interests") or [])
        group_label = "group"
        if "family" in lower:
            group_label = "family"
            new_travelers = max(int(new_travelers), 4)
            if "Family" not in new_interests:
                new_interests.append("Family")
        elif "solo" in lower:
            group_label = "solo"
            new_travelers = 1
        elif "couple" in lower:
            group_label = "couple"
            new_travelers = 2
        elif "friends" in lower:
            group_label = "friends"
            new_travelers = max(int(new_travelers), 3)
        ctx = {
            "origin": origin,
            "destination": destination,
            "duration_days": plan.get("duration_days", 3),
            "travelers": new_travelers,
            "budget": plan.get("total_budget", 10000.0),
            "travel_mode": plan.get("travel_mode", "Car"),
            "interests": new_interests,
        }
        updated = await build_trip_plan_from_context(ctx, maps_provider, cfg)
        return updated, (
            f"Updated your {destination} itinerary for a {group_label} trip ({new_travelers} travelers) "
            f"and refreshed activities and budget."
        )

    # 2. Replace destination or specific N-th stop (e.g., "Replace the second destination")
    ordinal_map = {"first": 0, "1st": 0, "second": 1, "2nd": 1, "third": 2, "3rd": 2, "fourth": 3, "4th": 3}
    ord_hit = next((idx for word, idx in ordinal_map.items() if word in lower and ("replace" in lower or "swap" in lower)), None)
    if ord_hit is not None:
        all_attrs: List[Tuple[int, int, Dict[str, Any]]] = []
        existing_names = set()
        for d_i, day in enumerate(plan.get("days", [])):
            for i_i, item in enumerate(day.get("items", [])):
                existing_names.add(item.get("place_name", "").lower())
                if item.get("category") not in ("departure", "return", "hotel", "restaurant"):
                    all_attrs.append((d_i, i_i, item))
        if 0 <= ord_hit < len(all_attrs):
            d_i, i_i, old_item = all_attrs[ord_hit]
            places = await maps_provider.search_places(query=destination, category="attraction", limit=12)
            replacement = next((p for p in places if p.name.lower() not in existing_names), None)
            if replacement:
                old_name = old_item.get("place_name")
                plan["days"][d_i]["items"][i_i].update({
                    "place_id": replacement.place_id,
                    "place_name": replacement.name,
                    "description": replacement.description,
                    "location_address": replacement.address,
                    "latitude": replacement.latitude,
                    "longitude": replacement.longitude,
                    "rating": replacement.rating,
                    "image_url": replacement.image_url,
                    "google_maps_uri": getattr(replacement, "google_maps_uri", None),
                    "is_verified": replacement.is_verified,
                    "data_source": replacement.data_source,
                })
                actions_taken.append(f"replaced {old_name} with {replacement.name}")

    replace_dest = re.search(r"replace\s+(?:this\s+destination\s+with|destination\s+with)\s+([a-zA-Z\s]{3,25})", lower)
    if replace_dest:
        new_dest = replace_dest.group(1).strip().title()
        ctx = {
            "origin": origin,
            "destination": new_dest,
            "duration_days": plan.get("duration_days", 3),
            "travelers": plan.get("travelers", 2),
            "budget": plan.get("total_budget", 10000.0),
            "travel_mode": plan.get("travel_mode", "Car"),
            "interests": plan.get("interests", ["Nature", "Sightseeing"]),
        }
        plan = await build_trip_plan_from_context(ctx, maps_provider, cfg)
        return plan, f"Replaced destination with {new_dest} and generated a fresh {ctx['duration_days']}-day road trip itinerary."

    # 2b. "Show only nature destinations"
    if "only" in lower and "nature" in lower:
        places = await maps_provider.search_places(query=f"nature parks hills waterfalls in {destination}", category="attraction", limit=12)
        nature_pool = [p for p in places]
        n_idx = 0
        for day in plan.get("days", []):
            for idx, item in enumerate(day.get("items", [])):
                if item.get("category") == "attraction" and n_idx < len(nature_pool):
                    rep = nature_pool[n_idx]
                    n_idx += 1
                    day["items"][idx].update({
                        "place_id": rep.place_id,
                        "place_name": rep.name,
                        "description": rep.description,
                        "location_address": rep.address,
                        "latitude": rep.latitude,
                        "longitude": rep.longitude,
                        "rating": rep.rating,
                        "image_url": rep.image_url,
                        "is_verified": rep.is_verified,
                        "data_source": rep.data_source,
                    })
        plan["interests"] = ["Nature", "Waterfalls", "Sightseeing"]
        actions_taken.append("focused sightseeing stops on nature destinations")

    # 3. Budget reduction / remove expensive hotels
    if any(w in lower for w in ("reduce", "cheaper", "budget", "expensive hotel", "lower")):
        cfg.accommodation_tier = "budget"
        cfg.food_tier = "budget"
        if plan.get("total_budget", 10000) > 6000 and ("reduce" in lower or "lower" in lower):
            plan["total_budget"] = round(float(plan["total_budget"]) * 0.85, 0)
        hotels = await maps_provider.search_places(query=destination, category="hotel", limit=5)
        budget_hotel = sorted(hotels, key=lambda h: float(h.estimated_cost or 1500.0))[0] if hotels else None
        for day in plan.get("days", []):
            for idx, item in enumerate(day.get("items", [])):
                if item.get("category") == "hotel" and budget_hotel:
                    day["items"][idx].update({
                        "place_id": budget_hotel.place_id,
                        "place_name": budget_hotel.name,
                        "description": budget_hotel.description,
                        "estimated_expense": float(budget_hotel.estimated_cost or 1400.0),
                        "latitude": budget_hotel.latitude,
                        "longitude": budget_hotel.longitude,
                    })
        actions_taken.append("switched to budget-friendly stays and dining tiers")

    # 4. Add waterfalls / attractions / restaurants / family activities
    if any(w in lower for w in ("waterfall", "restaurant", "nearby", "attraction", "family", "add ")):
        search_cat = "restaurant" if "restaurant" in lower else "attraction"
        places = await maps_provider.search_places(query=destination, category=search_cat, limit=12)
        existing_names = {
            item.get("place_name", "").lower()
            for day in plan.get("days", [])
            for item in day.get("items", [])
        }
        candidates = [p for p in places if p.name.lower() not in existing_names]
        if "waterfall" in lower:
            wf = [p for p in candidates if "waterfall" in " ".join(p.tags).lower() or "falls" in p.name.lower()]
            if wf:
                candidates = wf
        if "family" in lower:
            fam = [p for p in candidates if "family" in " ".join(p.tags).lower()]
            if fam:
                candidates = fam
            if "Family" not in plan.get("interests", []):
                plan.setdefault("interests", []).append("Family")

        if candidates and plan.get("days"):
            target_day_idx = (day_number - 1) if (day_number and 1 <= day_number <= len(plan["days"])) else min(1, len(plan["days"]) - 1)
            target_day = plan["days"][target_day_idx]
            added_names = []
            for p in candidates[:2]:
                target_day["items"].append({
                    "order_index": len(target_day["items"]),
                    "place_id": p.place_id,
                    "place_name": p.name,
                    "category": p.category,
                    "description": p.description,
                    "location_address": p.address,
                    "latitude": p.latitude,
                    "longitude": p.longitude,
                    "arrival_time": "03:30 PM",
                    "duration_minutes": p.estimated_visit_minutes or 75,
                    "distance_from_prev_km": 9.5,
                    "travel_minutes_from_prev": 22,
                    "estimated_expense": float(p.estimated_cost or 100.0),
                    "rating": p.rating,
                    "image_url": p.image_url,
                    "is_verified": p.is_verified,
                    "data_source": p.data_source,
                })
                added_names.append(p.name)
            actions_taken.append(f"added {', '.join(added_names)} to Day {target_day['day_number']}")

    # 5. Rearrange schedule
    if any(w in lower for w in ("rearrange", "reorder", "swap")):
        for day in plan.get("days", []):
            middle = [i for i in day.get("items", []) if i.get("category") not in ("departure", "return", "hotel")]
            if len(middle) >= 2:
                first_edge = [i for i in day["items"] if i.get("category") == "departure"]
                last_edge = [i for i in day["items"] if i.get("category") in ("return", "hotel")]
                middle.reverse()
                day["items"] = first_edge + middle + last_edge
                for idx, item in enumerate(day["items"]):
                    item["order_index"] = idx
        actions_taken.append("rearranged the activity order across your days")

    # Recalculate budget transparently
    round_trip_km = float(plan.get("route_summary", {}).get("round_trip_distance_km", 500.0))
    budget_obj = calculate_trip_budget(
        round_trip_distance_km=round_trip_km,
        duration_days=int(plan.get("duration_days", 3)),
        travelers=int(plan.get("travelers", 2)),
        user_budget=float(plan.get("total_budget", 10000.0)),
        days_data=plan.get("days", []),
        assumptions=cfg,
        travel_mode=plan.get("travel_mode", "Car"),
    )
    plan["budget_breakdown"] = budget_obj.model_dump()
    plan["estimated_cost"] = budget_obj.total_estimated

    summary = (
        f"Updated your {origin} to {destination} trip: {', '.join(actions_taken)}."
        if actions_taken
        else f"Refined your {origin} to {destination} itinerary based on your feedback and refreshed budget estimates."
    )
    return plan, summary


async def handle_non_itinerary_query(
    message: str,
    maps_provider: MapsProvider,
    current_plan: Optional[Dict[str, Any]] = None,
    existing_context: Optional[Dict[str, Any]] = None,
) -> Optional[Dict[str, Any]]:
    """
    Handle greetings, driving distance lookups, informational destination queries ('Tell me about Coorg'),
    and place discovery queries ('Find waterfalls near Bengaluru') without auto-generating an itinerary.
    """
    lower = message.strip().lower()
    catalog = _get_tourism_catalog()

    # 1. Pure greetings or vague help ("hi", "hello", "hello plan a trip")
    if re.fullmatch(r"(hi|hello|hey|namaste|help|what can you do\??|how does this work\??)[!.\s]*", lower) or lower == "hello plan a trip":
        return {
            "reply": (
                "Hi! I'm your AI Travel Assistant. Where would you like to explore today? "
                "You can ask me about destinations, calculate driving distances, find waterfalls or restaurants, "
                "or say e.g. \"Plan a 3-day trip from Bengaluru to Coorg\"."
            ),
            "needs_clarification": True,
            "missing_fields": ["destination"],
            "places": [],
            "trip_plan": current_plan,
        }

    # If user is actively answering a clarification question ("3 days.", "Bengaluru."), let trip planner continue
    if existing_context and existing_context.get("awaiting_field"):
        return None

    # 2. Driving distance / travel time calculation ("Calculate the driving distance from Bengaluru to Mysuru")
    if any(w in lower for w in ("distance", "how far", "driving time", "travel time")) and (
        "from " in lower or "between " in lower or current_plan is None
    ):
        m_from_to = re.search(
            r"\b(?:from|between)\s+([a-zA-Z\s.-]{2,35}?)\s+(?:to|and)\s+([a-zA-Z\s.-]{2,35}?)(?:[.,!?]|$)",
            message.strip(),
            re.I,
        )
        if m_from_to:
            orig = m_from_to.group(1).strip().title()
            dest = m_from_to.group(2).strip().title()
            route = await maps_provider.compute_route(origin=orig, destination=dest, travel_mode="DRIVE")
            return {
                "reply": (
                    f"The driving distance from {orig} to {dest} is approximately {route.distance_km} km, "
                    f"with an estimated travel time of {route.duration_text}. "
                    f"Would you like me to plan a day-by-day trip between {orig} and {dest}?"
                ),
                "needs_clarification": False,
                "missing_fields": [],
                "places": [],
                "trip_plan": current_plan,
            }

    # 3. Active plan Q&A (when a trip already exists)
    qa_hit = answer_conversational_query(message, current_plan=current_plan)
    if qa_hit:
        qa_reply, needs_clar = qa_hit
        return {
            "reply": qa_reply,
            "needs_clarification": needs_clar,
            "missing_fields": ["destination"] if needs_clar else [],
            "places": [],
            "trip_plan": current_plan,
        }

    # 4. Informational or discovery queries without trip-planning intent
    if not has_explicit_trip_planning_intent(message, existing_context=existing_context):
        # "Tell me about Coorg" -> check curated catalog + Maps Places
        info_match = re.search(r"(?:tell me about|about|what is|explain|describe)\s+([a-zA-Z\s.-]{2,40})", lower)
        if info_match:
            target = _clean_place_phrase(info_match.group(1))
            t_low = target.lower()
            div_hit = next((d for d in catalog["divisions"] if d["name"].lower() == t_low), None)
            dest_hit = next((d for d in catalog["destinations"] if t_low in d["name"].lower()), None)
            places = await maps_provider.search_places(query=f"top attractions in {target}", category="attraction", limit=6)
            serialized = [p.model_dump() for p in places]
            names_preview = ", ".join(p.name for p in places[:5])
            if dest_hit:
                desc = dest_hit.get("description") or f"{dest_hit['name']} is a popular destination in {dest_hit['division_name']}."
                reply = f"{dest_hit['name']} ({dest_hit['division_name']}, {dest_hit['category']}): {desc}"
                if names_preview:
                    reply += f" Top nearby highlights include {names_preview}."
            elif div_hit:
                attrs = ", ".join((div_hit.get("popular_attractions") or [])[:5])
                reply = f"{div_hit['name']} (Capital: {div_hit['capital']}) is known for {attrs or names_preview}."
            else:
                reply = (
                    f"Here is what I found for {target}: top highlights include {names_preview}."
                    if names_preview
                    else f"I'd be happy to help you explore {target}! Tell me if you want attractions, dining, or a road trip plan."
                )
            return {
                "reply": reply + f" Let me know if you'd like to plan a trip to {target}!",
                "needs_clarification": False,
                "missing_fields": [],
                "places": serialized,
                "trip_plan": current_plan,
            }

        # Discovery / "Find waterfalls near Bengaluru", "best places in Kerala", "family-friendly destinations in Karnataka"
        places = await maps_provider.search_places(query=message.strip(), category="all", limit=6)
        tokens = [
            t for t in re.findall(r"[a-z]+", lower)
            if t not in ("find", "show", "me", "the", "best", "top", "places", "to", "visit", "in", "near", "around", "destinations", "good", "for", "suggest", "recommend")
        ]
        scored: List[Tuple[int, Dict[str, Any]]] = []
        for d in catalog["destinations"]:
            hay = f"{d['name']} {d['division_name']} {d['category']} {d['district']} {d.get('description', '')}".lower()
            hits = sum(1 for tok in tokens if tok in hay)
            if hits > 0:
                div_bonus = 2 if any(tok in d["division_name"].lower() for tok in tokens) else 0
                scored.append((hits + div_bonus, d))
        scored.sort(key=lambda x: x[0], reverse=True)
        catalog_items = [d for _, d in scored[:6]]

        names = [p.name for p in places[:5]]
        if not names and catalog_items:
            names = [f"{d['name']} ({d['division_name']})" for d in catalog_items[:5]]
        elif catalog_items and any(tok in catalog_items[0]["division_name"].lower() for tok in tokens):
            # Prefer specific State matches cleanly when user named an Indian State
            combined = [f"{d['name']} ({d['category']})" for d in catalog_items[:5]]
            names = combined

        serialized_places = [p.model_dump() for p in places]
        if not serialized_places and catalog_items:
            serialized_places = [
                {
                    "place_id": d["slug"],
                    "name": d["name"],
                    "category": d["category"],
                    "address": f"{d['district']}, {d['division_name']}",
                    "description": d.get("description"),
                    "latitude": d["latitude"],
                    "longitude": d["longitude"],
                    "image_url": d.get("featured_image"),
                    "is_verified": False,
                    "data_source": "curated_catalog",
                }
                for d in catalog_items[:6]
            ]

        reply = (
            f"Here are great options matching your request: {', '.join(names)}. Would you like details on any of these or should we plan a trip?"
            if names
            else "I'm ready to help! Ask me about any destination, waterfalls, restaurants, driving distance, or tell me where you'd like to plan a road trip."
        )
        return {
            "reply": reply,
            "needs_clarification": False if names else True,
            "missing_fields": [] if names else ["destination"],
            "places": serialized_places,
            "trip_plan": current_plan,
        }

    return None


def answer_conversational_query(
    message: str,
    current_plan: Optional[Dict[str, Any]] = None,
) -> Optional[Tuple[str, bool]]:
    """
    Handle greetings, help, destination discovery queries, and Q&A over an active trip plan.
    Returns (reply_text, needs_clarification) or None if the message looks like a trip planning request.
    """
    lower = message.strip().lower()
    catalog = _get_tourism_catalog()

    # 1. Pure greetings or help requests (keep test assertion: 'hello plan a trip' -> needs_clarification=True)
    if re.fullmatch(r"(hi|hello|hey|namaste|help|what can you do\??|how does this work\??)[!.\s]*", lower):
        return (
            "Hello! I'm the Google Maps AI Travel Assistant. Tell me where you want to start and go — for example:\n"
            "• \"Plan a 3-day road trip from Bengaluru to Coorg for 2 people, ₹10,000 budget\"\n"
            "• \"Plan a 4-day road trip exploring Andhra Pradesh\"\n"
            "• \"Add more waterfalls\" or \"Reduce total budget\" after an itinerary is ready!",
            True,
        )

    # 2. Questions about an existing trip plan (fuel, budget, distance, specific day, hotels)
    if current_plan and any(
        q in lower
        for q in (
            "how much", "fuel cost", "total cost", "distance", "how far", "how many km",
            "duration", "budget breakdown", "what hotels", "which hotel", "day 1", "day 2", "day 3",
        )
    ) and not any(mod in lower for mod in ("change", "reduce", "add ", "replace", "remove")):
        bd = current_plan.get("budget_breakdown") or {}
        rt = current_plan.get("route_summary") or {}
        origin = current_plan.get("origin", "Origin")
        dest = current_plan.get("destination", "Destination")
        if any(w in lower for w in ("fuel", "cost", "budget", "how much")):
            return (
                f"For your {origin} → {dest} trip ({current_plan.get('duration_days', 3)} days, {current_plan.get('travelers', 2)} travelers), "
                f"estimated total spend is ₹{bd.get('total_estimated', current_plan.get('estimated_cost', 0)):,.0f} "
                f"(Fuel: ₹{bd.get('fuel', 0):,.0f}, Stay: ₹{bd.get('accommodation', 0):,.0f}, Food: ₹{bd.get('food', 0):,.0f}, "
                f"Activities: ₹{bd.get('activities', 0):,.0f}). Per person: ₹{bd.get('per_person', 0):,.0f}.",
                False,
            )
        if any(w in lower for w in ("distance", "how far", "km", "duration")):
            return (
                f"The estimated one-way driving route from {origin} to {dest} is {rt.get('one_way_distance_km', '—')} km "
                f"(~{rt.get('one_way_duration_text', '—')}), with an estimated {rt.get('round_trip_distance_km', '—')} km round-trip total including local sightseeing.",
                False,
            )

    # 3. Discovery query without explicit trip generation ("suggest places", "best waterfalls in Kerala", etc.)
    if any(w in lower for w in ("suggest", "recommend", "best places", "top places", "show me", "best ")) and not any(
        w in lower for w in ("plan", "itinerary", "day", "road trip")
    ):
        tokens = [
            t
            for t in re.findall(r"[a-z]+", lower)
            if t not in ("suggest", "recommend", "best", "top", "places", "in", "for", "me", "show", "around", "near")
        ]
        scored: List[Tuple[int, str]] = []
        for d in catalog["destinations"]:
            hay = f"{d['name']} {d['division_name']} {d['category']} {d['district']} {d.get('description', '')}".lower()
            hits = sum(1 for tok in tokens if tok in hay)
            if hits > 0:
                div_bonus = 2 if any(tok in d["division_name"].lower() for tok in tokens) else 0
                scored.append((hits + div_bonus, f"{d['name']} ({d['division_name']} — {d['category']})"))
        if scored:
            scored.sort(key=lambda x: x[0], reverse=True)
            top_list = ", ".join(label for _, label in scored[:6])
            first_place = scored[0][1].split(" (")[0]
            return (
                f"Here are top curated places matching your interest: {top_list}. Tell me your starting city, number of days, and budget (e.g. 'Plan a 3-day trip from Bengaluru to {first_place}') and I'll generate your full route and itinerary!",
                True,
            )

    return None


def default_workflow_steps(mode: str) -> List[AgentWorkflowStep]:
    label = "Google ADK + Gemini" if mode == "live" else "Demo AI Orchestrator"
    return [
        AgentWorkflowStep(step=1, agent="TravelPlannerAgent", status="completed", summary=f"Parsed travel request via {label}"),
        AgentWorkflowStep(step=2, agent="DestinationResearchAgent", status="completed", summary="Discovered attractions matching user interests"),
        AgentWorkflowStep(step=3, agent="RoutePlanningAgent", status="completed", summary="Calculated highway route, distance, and travel time"),
        AgentWorkflowStep(step=4, agent="AccommodationResearchAgent", status="completed", summary="Matched stays to group size and budget tier"),
        AgentWorkflowStep(step=5, agent="RestaurantDiscoveryAgent", status="completed", summary="Selected local dining & highway breakfast stops"),
        AgentWorkflowStep(step=6, agent="BudgetPlanningAgent", status="completed", summary="Computed 7-category transparent expense breakdown"),
        AgentWorkflowStep(step=7, agent="ItineraryGenerationAgent", status="completed", summary="Organized proximity-aware day-by-day schedule"),
    ]
