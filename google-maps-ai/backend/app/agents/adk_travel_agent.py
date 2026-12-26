import json
import logging
import os
import re
from typing import Any, Dict, List, Optional

from app.core.config import get_settings
from app.schemas.ai import BudgetAssumptions
from app.services.budget_service import calculate_trip_budget
from app.services.maps_provider import MapsProvider, get_maps_provider
from app.services.mcp_maps_adapter import GoogleMapsMCPAdapter

logger = logging.getLogger(__name__)


def _extract_json_block(text: str) -> Optional[Dict[str, Any]]:
    """Extract JSON object from raw LLM response text or markdown code fence."""
    if not text:
        return None
    fenced = re.search(r"```(?:json)?\s*(\{.*?\})\s*```", text, re.S)
    candidate = fenced.group(1) if fenced else text
    try:
        return json.loads(candidate)
    except json.JSONDecodeError:
        brace_match = re.search(r"(\{.*\})", candidate, re.S)
        if brace_match:
            try:
                return json.loads(brace_match.group(1))
            except json.JSONDecodeError:
                return None
    return None


class ADKTravelPlannerEngine:
    """
    Google Agent Development Kit (ADK) Multi-Agent Travel Planner.
    Coordinates specialized ADK LlmAgents and FunctionTools (+ optional Google Maps MCP Toolset).
    """

    def __init__(self, maps_provider: Optional[MapsProvider] = None) -> None:
        self.settings = get_settings()
        self.maps_provider = maps_provider or get_maps_provider()
        self.mcp_adapter = GoogleMapsMCPAdapter()

    def _build_tools(self) -> List[Any]:
        maps_provider = self.maps_provider

        async def search_attractions_tool(destination: str, interest: str = "attraction") -> str:
            """Search real tourist attractions and points of interest near a destination using Google Places API."""
            places = await maps_provider.search_places(query=f"{interest} in {destination}", category="attraction", limit=8)
            return json.dumps([p.model_dump() for p in places])

        async def nearby_search_tool(latitude: float, longitude: float, category: str = "attraction", radius_meters: int = 15000) -> str:
            """Find real nearby attractions, restaurants, or hotels around coordinates using Places Nearby Search."""
            places = await maps_provider.nearby_search(
                latitude=latitude,
                longitude=longitude,
                radius_meters=radius_meters,
                category=category,
                limit=6,
            )
            return json.dumps([p.model_dump() for p in places])

        async def search_restaurants_tool(destination: str, cuisine_hint: str = "local food") -> str:
            """Discover restaurants and highway dining options near a destination."""
            places = await maps_provider.search_places(query=f"{cuisine_hint} restaurant in {destination}", category="restaurant", limit=5)
            return json.dumps([p.model_dump() for p in places])

        async def search_hotels_tool(destination: str, tier: str = "mid") -> str:
            """Find accommodation and hotel options in the destination."""
            places = await maps_provider.search_places(query=f"{tier} hotel stay in {destination}", category="hotel", limit=4)
            return json.dumps([p.model_dump() for p in places])

        async def compute_route_tool(
            origin: str,
            destination: str,
            waypoints_csv: str = "",
            travel_mode: str = "DRIVE",
        ) -> str:
            """Calculate road route, distance (km), legs, and travel duration between origin, optional comma-separated waypoints, and destination."""
            waypoints = [w.strip() for w in waypoints_csv.split(",") if w.strip()] if waypoints_csv else None
            route = await maps_provider.compute_route(
                origin=origin,
                destination=destination,
                waypoints=waypoints,
                travel_mode=travel_mode,
            )
            return route.model_dump_json()

        def calculate_budget_tool(
            round_trip_distance_km: float,
            duration_days: int,
            travelers: int,
            user_budget: float,
            accommodation_tier: str = "mid",
            food_tier: str = "mid",
        ) -> str:
            """Compute a transparent 7-category road trip expense breakdown."""
            cfg = BudgetAssumptions(accommodation_tier=accommodation_tier, food_tier=food_tier)
            bd = calculate_trip_budget(
                round_trip_distance_km=round_trip_distance_km,
                duration_days=duration_days,
                travelers=travelers,
                user_budget=user_budget,
                assumptions=cfg,
            )
            return bd.model_dump_json()

        async def get_session_context_tool() -> str:
            """Retrieve known conversation trip context (origin, destination, duration_days, budget) and active itinerary summary."""
            payload = {
                "trip_context": session_context or {},
                "has_active_plan": bool(current_plan),
                "active_plan_summary": {
                    "title": current_plan.get("title"),
                    "origin": current_plan.get("origin"),
                    "destination": current_plan.get("destination"),
                    "duration_days": current_plan.get("duration_days"),
                    "travelers": current_plan.get("travelers"),
                    "total_budget": current_plan.get("total_budget"),
                    "estimated_cost": current_plan.get("estimated_cost"),
                } if current_plan else None,
            }
            return json.dumps(payload)

        return [
            search_attractions_tool,
            search_restaurants_tool,
            search_hotels_tool,
            compute_route_tool,
            calculate_budget_tool,
            nearby_search_tool,
            get_session_context_tool,
        ]

    _shared_session_service: Any = None

    async def run_travel_planner(
        self,
        user_message: str,
        user_id: str,
        session_id: Optional[str] = None,
        history: Optional[List[Dict[str, str]]] = None,
        session_context: Optional[Dict[str, Any]] = None,
        current_plan: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        if not self.settings.has_gemini_credentials:
            raise RuntimeError("GEMINI_API_KEY is not configured for live ADK execution.")

        # Ensure ADK / google-genai sees the API key
        os.environ.setdefault("GOOGLE_API_KEY", self.settings.effective_gemini_key)

        from google.adk.agents import LlmAgent
        from google.adk.runners import Runner
        from google.adk.sessions import InMemorySessionService
        from google.genai import types

        if ADKTravelPlannerEngine._shared_session_service is None:
            ADKTravelPlannerEngine._shared_session_service = InMemorySessionService()

        tools = self._build_tools()
        mcp_toolset, _ = await self.mcp_adapter.build_adk_mcp_toolset()
        if mcp_toolset is not None:
            tools.append(mcp_toolset)

        model_name = self.settings.GEMINI_MODEL

        destination_research_agent = LlmAgent(
            name="DestinationResearchAgent",
            model=model_name,
            description="Researches tourist attractions, waterfalls, viewpoints, and nearby landmarks.",
            instruction="Use search_attractions_tool and nearby_search_tool to find real tourist attractions matching the user's interests. Never invent places.",
            tools=[tools[0], tools[5]],
        )
        route_planning_agent = LlmAgent(
            name="RoutePlanningAgent",
            model=model_name,
            description="Computes road routes, highway distances, and estimated driving durations.",
            instruction="Use compute_route_tool to fetch real route distances and travel durations. Never invent distances.",
            tools=[tools[3]],
        )
        accommodation_research_agent = LlmAgent(
            name="AccommodationResearchAgent",
            model=model_name,
            description="Finds suitable hotels, homestays, and resorts matching the traveler's budget.",
            instruction="Use search_hotels_tool to discover real stays suitable for the budget.",
            tools=[tools[2]],
        )
        restaurant_discovery_agent = LlmAgent(
            name="RestaurantDiscoveryAgent",
            model=model_name,
            description="Discovers local restaurants, cafes, and highway breakfast stops.",
            instruction="Use search_restaurants_tool to recommend authentic local dining options.",
            tools=[tools[1]],
        )
        budget_planning_agent = LlmAgent(
            name="BudgetPlanningAgent",
            model=model_name,
            description="Calculates transparent estimated fuel, accommodation, food, activities, parking, tolls, and misc costs.",
            instruction="Use calculate_budget_tool to compute the 7-category estimated budget. Clearly mark all prices as estimates.",
            tools=[tools[4]],
        )
        itinerary_generation_agent = LlmAgent(
            name="ItineraryGenerationAgent",
            model=model_name,
            description="Organizes discovered places into a practical, proximity-aware day-by-day schedule.",
            instruction="Assemble realistic day-by-day schedules avoiding excessive backtracking.",
        )

        root_instruction = """
You are Google Maps AI's user-driven Travel Assistant built with Google ADK.
Core Behaviour Rules:
1. Always respond directly to the actual latest user message. Never generate unsolicited itineraries or invent preferences, destinations, or budgets.
2. Call get_session_context_tool when needed to recall earlier turns in this conversation (such as destination, duration_days, origin, or an active trip plan).
3. If the user asks a general question, asks about a place ('Tell me about Coorg'), searches for attractions ('Find waterfalls near Bengaluru'), or asks for a driving distance ('Calculate the driving distance from Bengaluru to Mysuru'), answer concisely using your Maps/Places tools and return JSON with "trip_plan": null (and optional "places": [...]). Do NOT auto-generate a multi-day itinerary unless they asked to plan/modify a trip.
4. If the user wants to plan a trip and essential details (destination, duration_days, or origin) are missing, ask ONE friendly follow-up question at a time with JSON:
{"needs_clarification": true, "reply": "<single clear question>", "missing_fields": ["..."], "extracted_request": {...}, "trip_plan": null}
5. Only when planning or modifying a trip with sufficient details, coordinate sub-agents/tools (never inventing places, coordinates, distances, or prices) and return ONLY valid JSON:
{
  "needs_clarification": false,
  "reply": "<concise conversational summary>",
  "extracted_request": {"origin": "...", "destination": "...", "duration_days": 3, "travelers": 2, "budget": 10000, "travel_mode": "Car", "interests": ["..."]},
  "places": [],
  "trip_plan": { ... }
}
"""

        root_agent = LlmAgent(
            name="TravelPlannerAgent",
            model=model_name,
            description="Main user-driven conversational travel assistant and trip planner.",
            instruction=root_instruction,
            tools=tools,
            sub_agents=[
                destination_research_agent,
                route_planning_agent,
                accommodation_research_agent,
                restaurant_discovery_agent,
                budget_planning_agent,
                itinerary_generation_agent,
            ],
        )

        session_service = ADKTravelPlannerEngine._shared_session_service
        runner = Runner(agent=root_agent, session_service=session_service, app_name="google_maps_ai")
        adk_sess_id = session_id or f"adk_{user_id}"

        existing_sess = await session_service.get_session(
            app_name="google_maps_ai",
            user_id=user_id,
            session_id=adk_sess_id,
        )
        if existing_sess is None:
            existing_sess = await session_service.create_session(
                app_name="google_maps_ai",
                user_id=user_id,
                session_id=adk_sess_id,
                state={"trip_context": session_context or {}},
            )
            # Replay prior turns if restoring an existing DB conversation
            if history:
                from google.adk.events import Event
                for turn in history[-10:]:
                    role = "model" if turn.get("role") == "assistant" else "user"
                    ev = Event(
                        author="TravelPlannerAgent" if role == "model" else "user",
                        content=types.Content(role=role, parts=[types.Part.from_text(text=turn.get("content", ""))]),
                    )
                    await session_service.append_event(session=existing_sess, event=ev)

        # Keep system instructions & context strictly separate from the actual user message
        content = types.Content(role="user", parts=[types.Part.from_text(text=user_message)])

        final_text = ""
        async for event in runner.run_async(user_id=user_id, session_id=existing_sess.id, new_message=content):
            if event.is_final_response() and event.content and event.content.parts:
                final_text = "".join(getattr(part, "text", "") or "" for part in event.content.parts)

        parsed = _extract_json_block(final_text)
        if not parsed:
            if final_text.strip():
                return {
                    "needs_clarification": False,
                    "reply": final_text.strip(),
                    "extracted_request": session_context or {},
                    "trip_plan": current_plan,
                }
            raise ValueError("ADK agent returned empty response; falling back to structured builder.")
        return parsed
