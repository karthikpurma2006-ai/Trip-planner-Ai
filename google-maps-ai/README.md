# Google Maps AI — Intelligent Agent-Based Travel Planning & Road Trip Recommendation System

**Google Maps AI** is a production-style, full-stack conversational AI road-trip planning platform built with **Next.js (TypeScript + Tailwind CSS)**, **FastAPI (Python)**, **PostgreSQL + Alembic**, **Google Agent Development Kit (ADK) + Gemini**, and **Google Maps Platform (Places API New, Routes API v2, Maps JS API, and Google Maps MCP)**.

> **Project Notice:** This is an independent academic and software engineering project. It is **not** an official Google product. Whenever live Google API credentials are absent or `APP_MODE=demo` is set, the application runs in a clearly labeled **DEMO MODE** with sample coordinates, editorial destinations, and transparent budget estimates.

---

## Key Features

- **Conversational AI Trip Planner (`/planner`):** Understands natural-language requests (origin, destination, duration, travelers, budget, travel mode, and interests), asks clarifying follow-ups only when needed, and preserves trip context during follow-up refinements (*"Add more waterfalls"*, *"Reduce budget"*, *"Change the trip to 2 days"*, *"Make it family friendly"*).
- **Google ADK Multi-Agent Architecture:** `TravelPlannerAgent` coordinates 6 specialized modules:
  1. `DestinationResearchAgent`
  2. `RoutePlanningAgent`
  3. `AccommodationResearchAgent`
  4. `RestaurantDiscoveryAgent`
  5. `BudgetPlanningAgent`
  6. `ItineraryGenerationAgent`
- **Google Maps Platform & MCP Integration:** Supports Google Places API (New), Routes API v2, Maps JavaScript API, and Google Maps MCP via ADK `MCPToolset` (`stdio`, `streamable_http`, or `sse`), with a clean `MapsProvider` abstraction for switching between Live and Demo providers.
- **Interactive Trip Map:** Plots Origin, Destination, Attractions, Restaurants, and Hotels with route polylines, zoom controls, category filters, and clickable place cards with **Add to Itinerary** and **Save** actions.
- **Day-by-Day Itinerary Editor:** Add places via search, edit timings/expenses, reorder stops, remove activities, regenerate a single day, or regenerate the entire itinerary.
- **Smart 7-Category Budget Calculator:** Calculates **Fuel**, **Accommodation**, **Food**, **Activities**, **Parking**, **Tolls**, and **Miscellaneous** with editable mileage (`km/L`), fuel price (`₹/L`), stay tier, food tier, per-person cost, daily average, remaining budget, and overrun warnings.
- **Explore Popular Indian Destinations (`/explore`):** Curated editorial catalog (Coorg, Ooty, Mysuru, Goa, Munnar, Wayanad, Chikmagalur, Hampi, Kodaikanal, Gokarna) with filters and one-click send to the AI Planner.
- **Authentication, Dashboard, Saved Trips & Preferences:** Argon2 password hashing, JWT bearer auth, server-side ownership checks on all user resources, trip duplication/completion, saved places, and travel preferences.

---

## Project Structure

```text
google-maps-ai/
├── frontend/                  # Next.js 15 (App Router, TypeScript, Tailwind CSS)
│   ├── app/                   # /, /explore, /planner, /dashboard, /trips, /trips/[id], /saved, /profile, /about, /login, /register
│   ├── components/            # Navbar, Footer, InteractiveTripMap, ItineraryEditor, BudgetCalculatorCard
│   ├── context/               # AuthContext & toast notifications
│   ├── lib/                   # API client with JWT injection
│   ├── types/                 # Shared TypeScript interfaces
│   ├── Dockerfile
│   └── package.json
├── backend/                   # FastAPI + SQLAlchemy + Alembic + Google ADK
│   ├── app/
│   │   ├── agents/            # adk_travel_agent.py, demo_ai_agent.py, orchestrator.py
│   │   ├── api/routes/        # auth, trips, ai, places, maps, preferences, dashboard
│   │   ├── core/              # config, security (Argon2 + JWT), rate_limit
│   │   ├── database/          # SQLAlchemy engine & session
│   │   ├── models/            # 9 relational ORM tables
│   │   ├── schemas/           # Pydantic v2 validation schemas
│   │   ├── services/          # maps_provider, mcp_maps_adapter, budget_service, explore_service
│   │   └── main.py
│   ├── alembic/               # Database migrations
│   ├── tests/                 # Pytest integration suite
│   ├── Dockerfile
│   └── requirements.txt
├── docs/
│   └── architecture.md
├── docker-compose.yml
├── .env.example
└── README.md
```

---

## Prerequisites (Windows)

- **Python 3.10+**
- **Node.js 20+ (LTS)** and **npm**
- **PostgreSQL 15/16** (local installation or Docker Desktop)
- Optional for Live Mode:
  - **Google Gemini API Key** (from Google AI Studio)
  - **Google Maps Platform API Key** (Places API New, Routes API, Maps JavaScript API, Geocoding API enabled)

---

## Installation & Setup (Windows PowerShell)

### 1. Clone / Open the Project

```powershell
cd "google-maps-ai"
Copy-Item .env.example .env
```

### 2. Backend Setup

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

### 3. Frontend Setup

Open a second PowerShell terminal:

```powershell
cd google-maps-ai\frontend
npm install
```

---

## Environment Variables (`.env`)

Copy `.env.example` to `.env` at the repository root (and optionally `frontend/.env.local`). Key variables:

| Variable | Description |
| :--- | :--- |
| `APP_MODE` | `auto` (live when keys exist, else demo), `demo` (always demo), or `live` |
| `DATABASE_URL` | PostgreSQL URL: `postgresql+psycopg2://postgres:postgres@localhost:5432/google_maps_ai` (or `sqlite:///./google_maps_ai_dev.db` for quick local demo) |
| `JWT_SECRET_KEY` | Random 32+ char secret for signing JWTs |
| `GEMINI_API_KEY` | Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey) |
| `GEMINI_MODEL` | Default `gemini-2.5-flash` |
| `GOOGLE_MAPS_SERVER_API_KEY` | Server-side Google Maps key (Places API New, Routes API, Geocoding API — never exposed to browser) |
| `GOOGLE_MAPS_MCP_ENABLED` | `true` or `false` to attach ADK `MCPToolset` |
| `GOOGLE_MAPS_MCP_TRANSPORT` | `streamable_http` (recommended), `stdio`, or `sse` |
| `GOOGLE_MAPS_MCP_URL` | `https://mapstools.googleapis.com/mcp` |
| `NEXT_PUBLIC_API_URL` | Backend URL (default `http://localhost:8000`) |
| `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` | Browser-restricted Google Maps JS API key (optional; Demo Map used if blank) |

---

## Database Setup & Migrations (PostgreSQL)

### Option A: PostgreSQL via Docker Compose (Recommended)

```powershell
cd google-maps-ai
docker compose up -d postgres
```

### Option B: Local PostgreSQL

Create database `google_maps_ai` in pgAdmin or `psql`:

```sql
CREATE DATABASE google_maps_ai;
```

### Run Alembic Migrations

```powershell
cd google-maps-ai\backend
.\.venv\Scripts\Activate.ps1
$env:DATABASE_URL="postgresql+psycopg2://postgres:postgres@localhost:5432/google_maps_ai"
alembic upgrade head
```

---

## Running the Application (PowerShell)

### Run in Demo Mode (No API Keys Required)

With `APP_MODE=auto` (or `APP_MODE=demo`) and no API keys set, the system runs in **DEMO MODE** automatically.

**Terminal 1 — Start Backend (FastAPI):**
```powershell
cd google-maps-ai\backend
.\.venv\Scripts\Activate.ps1
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```
- Swagger API Docs: `http://localhost:8000/docs`
- Health Check: `http://localhost:8000/api/health`

**Terminal 2 — Start Frontend (Next.js):**
```powershell
cd google-maps-ai\frontend
npm run dev
```
- Web Application: `http://localhost:3000`

### Full Docker Compose Stack (Frontend + Backend + PostgreSQL)

```powershell
cd google-maps-ai
docker compose up --build
```

---

## Enabling Google Gemini, Maps APIs & Google Maps MCP

1. **Google Gemini API:** Create a key in Google AI Studio and set `GEMINI_API_KEY` in `.env`.
2. **Google Maps Platform:** In Google Cloud Console, enable:
   - **Places API (New)**
   - **Routes API**
   - **Geocoding API**
   - **Maps JavaScript API**
   Set `GOOGLE_MAPS_SERVER_API_KEY` in `.env` and `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` in `frontend/.env.local`.
3. **Google Maps MCP (Optional):**
   Reference: `https://developers.google.com/maps/ai/maps-experience-agent-tools/reference/mcp`.
   Set `GOOGLE_MAPS_MCP_ENABLED=true`, `GOOGLE_MAPS_MCP_TRANSPORT=streamable_http`, and `GOOGLE_MAPS_MCP_URL=https://mapstools.googleapis.com/mcp` (authenticated via `X-Goog-Api-Key`). If MCP is disabled or unreachable, the backend uses direct Google Maps Platform REST APIs or Demo Mode automatically.

---

## Running Tests

### Backend Tests (Pytest)

```powershell
cd google-maps-ai\backend
.\.venv\Scripts\Activate.ps1
pytest tests -v
```

### Frontend Typecheck & Production Build

```powershell
cd google-maps-ai\frontend
npx tsc --noEmit
npm run build
```

---

## Deployment

- **Frontend (Vercel):** Deploy `google-maps-ai/frontend` to Vercel and configure `NEXT_PUBLIC_API_URL` and `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`.
- **Backend (Google Cloud Run):** Build `google-maps-ai/backend/Dockerfile`, configure `DATABASE_URL` (Cloud SQL / Neon / Supabase Postgres), `JWT_SECRET_KEY`, `GEMINI_API_KEY`, `GOOGLE_MAPS_API_KEY`, and `CORS_ORIGINS`.

---

## Common Errors & Solutions

| Issue | Solution |
| :--- | :--- |
| `CORS error` in browser | Add your frontend URL to `CORS_ORIGINS` in `.env` and restart FastAPI. |
| `401 Unauthorized` on Dashboard/Trips | Sign in via `/login` or register a new account at `/register`. |
| `connection refused` to Postgres | Start PostgreSQL (`docker compose up -d postgres`) or use SQLite `DATABASE_URL=sqlite:///./google_maps_ai_dev.db` for local demo. |
| Maps showing `Demo Interactive Map` | Expected when `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` is empty. Add your browser key and restart Next.js to load live Google Maps JS. |
