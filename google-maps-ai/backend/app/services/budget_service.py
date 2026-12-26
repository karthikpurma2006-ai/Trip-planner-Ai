from typing import Any, Dict, List, Optional
from app.schemas.ai import BudgetAssumptions, BudgetBreakdown


ACCOMMODATION_PER_NIGHT = {
    "budget": 1400.0,
    "mid": 2600.0,
    "luxury": 6000.0,
}

FOOD_PER_PERSON_PER_DAY = {
    "budget": 450.0,
    "mid": 750.0,
    "luxury": 1500.0,
}


def calculate_trip_budget(
    round_trip_distance_km: float,
    duration_days: int,
    travelers: int,
    user_budget: float,
    days_data: Optional[List[Dict[str, Any]]] = None,
    assumptions: Optional[BudgetAssumptions] = None,
    travel_mode: str = "Car",
) -> BudgetBreakdown:
    """
    Transparently estimate trip expenses across all 7 categories.
    Never invents confirmed ticket fares for trains, buses, or flights,
    and never represents estimated costs as confirmed booking prices.
    """
    cfg = assumptions or BudgetAssumptions()
    nights = max(duration_days - 1, 1)
    rooms = max((travelers + 1) // 2, 1)
    mode_l = (travel_mode or "Car").lower()

    is_non_motor = mode_l in ("bicycle", "walk")
    is_public_or_air = mode_l in ("train", "bus", "flight", "transit")
    is_two_wheeler = mode_l in ("bike", "motorcycle", "two_wheeler")

    # Fuel calculation only applies to personal fuel vehicles (Car / Motorcycle / Road transport)
    if is_non_motor or is_public_or_air:
        fuel = 0.0
    elif is_two_wheeler:
        mileage = max(cfg.vehicle_mileage_km_per_l, 30.0)
        fuel = round((round_trip_distance_km / mileage) * cfg.fuel_price_per_l, 0)
    else:
        fuel = round((round_trip_distance_km / cfg.vehicle_mileage_km_per_l) * cfg.fuel_price_per_l, 0)

    # Accommodation
    night_rate = ACCOMMODATION_PER_NIGHT.get(cfg.accommodation_tier, 2600.0)
    accommodation = round(nights * rooms * night_rate, 0)

    # Food
    food_rate = FOOD_PER_PERSON_PER_DAY.get(cfg.food_tier, 750.0)
    food = round(duration_days * travelers * food_rate, 0)

    # Activities (sum item expenses if available, else estimate per day)
    activities = 0.0
    if days_data:
        for day in days_data:
            for item in day.get("items", []):
                cat = str(item.get("category", "")).lower()
                if cat not in ("hotel", "stay", "accommodation", "restaurant", "food", "departure", "return"):
                    activities += float(item.get("estimated_expense") or 0.0)
    if activities <= 0:
        activities = round(duration_days * travelers * 250.0, 0)
    else:
        activities = round(activities, 0)

    # Parking & Tolls only apply to motor vehicles driven by the traveler
    parking = round(duration_days * 150.0, 0) if (not is_non_motor and not is_public_or_air) else 0.0
    tolls = (
        round(max(round_trip_distance_km * 1.15, 200.0), 0)
        if mode_l in ("car", "suv", "van", "drive", "other")
        else 0.0
    )

    # Miscellaneous (water, local transfers, tips ~5%)
    subtotal = fuel + accommodation + food + activities + parking + tolls
    miscellaneous = round(max(subtotal * 0.05, 300.0), 0)

    total_estimated = round(subtotal + miscellaneous, 0)
    per_person = round(total_estimated / max(travelers, 1), 0)
    daily_average = round(total_estimated / max(duration_days, 1), 0)
    remaining = round(user_budget - total_estimated, 0)

    note = "All figures are transparent estimates for planning only, not confirmed booking prices."
    if is_public_or_air:
        note = (
            f"{travel_mode} ticket fares are excluded (live carrier fares not queried — verify ticket prices separately). "
            "Estimates cover local accommodation, food, activities, and buffer."
        )

    return BudgetBreakdown(
        fuel=fuel,
        accommodation=accommodation,
        food=food,
        activities=activities,
        parking=parking,
        tolls=tolls,
        miscellaneous=miscellaneous,
        total_estimated=total_estimated,
        per_person=per_person,
        daily_average=daily_average,
        user_budget=user_budget,
        budget_remaining=remaining,
        exceeds_budget=total_estimated > user_budget,
        is_estimate=True,
        assumptions={
            "vehicle_mileage_km_per_l": cfg.vehicle_mileage_km_per_l,
            "fuel_price_per_l": cfg.fuel_price_per_l,
            "round_trip_distance_km": round(round_trip_distance_km, 1),
            "nights": nights,
            "rooms": rooms,
            "accommodation_tier": cfg.accommodation_tier,
            "food_tier": cfg.food_tier,
            "transport_mode": travel_mode,
            "note": note,
        },
    )
