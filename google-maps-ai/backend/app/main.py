import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from slowapi.errors import RateLimitExceeded
from slowapi.middleware import SlowAPIMiddleware

from app.api.routes import ai, auth, dashboard, maps, places, preferences, tourism, trips
from app.core.config import get_settings
from app.core.rate_limit import limiter
from app.database.session import Base, engine
from app.services.mcp_maps_adapter import GoogleMapsMCPAdapter
from app.services.tourism_seed import seed_india_tourism_if_empty

settings = get_settings()

logging.basicConfig(
    level=getattr(logging, settings.LOG_LEVEL.upper(), logging.INFO),
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger("google_maps_ai")


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Ensure tables exist and India Tourism catalog is seeded
    Base.metadata.create_all(bind=engine)
    seed_india_tourism_if_empty()
    logger.info(
        "Started %s v%s | demo_mode=%s | ai_live=%s | maps_live=%s",
        settings.APP_NAME,
        settings.APP_VERSION,
        settings.is_demo_mode,
        settings.is_ai_live,
        settings.is_maps_live,
    )
    yield


app = FastAPI(
    title="Google Maps AI API",
    description=(
        "Intelligent Agent-Based Travel Planning and Road Trip Recommendation System "
        "powered by FastAPI, Google ADK, Gemini, and Google Maps APIs / MCP."
    ),
    version=settings.APP_VERSION,
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc",
)

app.state.limiter = limiter
app.add_middleware(SlowAPIMiddleware)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(RateLimitExceeded)
async def rate_limit_handler(request: Request, exc: RateLimitExceeded):
    return JSONResponse(
        status_code=status.HTTP_429_TOO_MANY_REQUESTS,
        content={"detail": "Rate limit exceeded. Please wait a moment and try again."},
    )


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    logger.exception("Unhandled error on %s %s", request.method, request.url.path)
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={"detail": "An unexpected server error occurred. Please try again."},
    )


@app.get("/api/health", tags=["System"])
def health_check():
    mcp_status = GoogleMapsMCPAdapter().status()
    return {
        "status": "ok",
        "app_name": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "mode": "demo" if settings.is_demo_mode else "live",
        "demo_mode": settings.is_demo_mode,
        "ai_live": settings.is_ai_live,
        "maps_live": settings.is_maps_live,
        "gemini_model": settings.GEMINI_MODEL if settings.is_ai_live else "demo_orchestrator",
        "mcp": mcp_status,
    }


app.include_router(auth.router)
app.include_router(trips.router)
app.include_router(ai.router)
app.include_router(places.router)
app.include_router(maps.router)
app.include_router(preferences.router)
app.include_router(dashboard.router)
app.include_router(tourism.router)
