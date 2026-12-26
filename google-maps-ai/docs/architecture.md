# Google Maps AI — System Architecture

## 1. High-Level Overview

Google Maps AI separates responsibilities across four layers:
1. **Frontend (Next.js 15 + React 19 + TypeScript + Tailwind CSS)**
   - Landing, Explore, AI Trip Planner, My Trips, Saved Places & Preferences, Dashboard, Profile, About, Auth pages.
   - `InteractiveTripMap` switches automatically between Live Google Maps JS API (`NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`) and the offline Demo Coordinate Map.
2. **REST API & Auth Layer (FastAPI + Pydantic v2 + SlowAPI)**
   - Stateless JWT authentication with Argon2 password hashing (`passlib[argon2]`).
   - Server-side ownership checks on every `/api/trips`, `/api/places/favorites`, and `/api/ai/conversations` endpoint.
3. **AI & Maps Orchestration Layer (Google ADK + Gemini + Maps Provider + MCP Adapter)**
   - `TravelPlannerAgent` (`LlmAgent` + `Runner` + `InMemorySessionService`) coordinates 6 sub-agents:
     - `DestinationResearchAgent`
     - `RoutePlanningAgent`
     - `AccommodationResearchAgent`
     - `RestaurantDiscoveryAgent`
     - `BudgetPlanningAgent`
     - `ItineraryGenerationAgent`
   - `GoogleMapsMCPAdapter` initializes `MCPToolset` (`stdio`, `streamable_http`, or `sse`) when `GOOGLE_MAPS_MCP_ENABLED=true`.
   - `DemoMapsProvider` + `demo_ai_agent` power Demo Mode transparently whenever `APP_MODE=demo` or API keys are absent.
4. **Persistence Layer (PostgreSQL + SQLAlchemy 2.0 + Alembic)**
   - 9 tables: `users`, `user_profiles`, `travel_preferences`, `trips`, `trip_days`, `itinerary_items`, `saved_places`, `conversations`, `conversation_messages`.
