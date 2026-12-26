from functools import lru_cache
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(".env", "../.env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_NAME: str = "Google Maps AI"
    APP_VERSION: str = "1.0.0"
    ENVIRONMENT: str = "development"
    APP_MODE: str = "auto"  # auto | demo | live
    LOG_LEVEL: str = "INFO"

    BACKEND_HOST: str = "0.0.0.0"
    BACKEND_PORT: int = 8000
    CORS_ORIGINS: str = "http://localhost:3000,http://127.0.0.1:3000"

    # Security
    JWT_SECRET_KEY: str = "dev-insecure-secret-change-in-production-min-32-chars"
    JWT_ALGORITHM: str = "HS256"
    JWT_ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440

    # Database (PostgreSQL primary; SQLite supported for local/test overrides via DATABASE_URL)
    DATABASE_URL: str = "sqlite:///./google_maps_ai_dev.db"

    # Google Gemini & ADK
    GEMINI_API_KEY: str = ""
    GOOGLE_API_KEY: str = ""
    GEMINI_MODEL: str = "gemini-2.5-flash"

    # Google Maps Platform (Server-side key — NEVER expose to browser)
    GOOGLE_MAPS_SERVER_API_KEY: str = ""
    GOOGLE_MAPS_API_KEY: str = ""  # Legacy alias supported if GOOGLE_MAPS_SERVER_API_KEY is unset

    # Google Maps MCP Integration (https://developers.google.com/maps/ai/maps-experience-agent-tools/reference/mcp)
    GOOGLE_MAPS_MCP_ENABLED: bool = False
    GOOGLE_MAPS_MCP_TRANSPORT: str = "streamable_http"  # streamable_http | stdio | sse
    GOOGLE_MAPS_MCP_URL: str = "https://mapstools.googleapis.com/mcp"
    GOOGLE_MAPS_MCP_COMMAND: str = "npx"
    GOOGLE_MAPS_MCP_ARGS: str = "-y,@modelcontextprotocol/server-google-maps"

    @property
    def cors_origin_list(self) -> List[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]

    @property
    def effective_gemini_key(self) -> str:
        return (self.GEMINI_API_KEY or self.GOOGLE_API_KEY or "").strip()

    @property
    def effective_maps_server_key(self) -> str:
        return (self.GOOGLE_MAPS_SERVER_API_KEY or self.GOOGLE_MAPS_API_KEY or "").strip()

    @property
    def has_gemini_credentials(self) -> bool:
        return bool(self.effective_gemini_key)

    @property
    def has_maps_credentials(self) -> bool:
        return bool(self.effective_maps_server_key)

    @property
    def is_demo_mode(self) -> bool:
        mode = self.APP_MODE.lower().strip()
        if mode == "demo":
            return True
        if mode == "live":
            return False
        # auto mode: live when Google Maps key is present (with or without Gemini)
        # Full live AI + Maps requires both; partial live allows Maps endpoints to use live Places/Routes
        return not (self.has_gemini_credentials and self.has_maps_credentials)

    @property
    def is_ai_live(self) -> bool:
        mode = self.APP_MODE.lower().strip()
        if mode == "demo":
            return False
        return self.has_gemini_credentials

    @property
    def is_maps_live(self) -> bool:
        mode = self.APP_MODE.lower().strip()
        if mode == "demo":
            return False
        return self.has_maps_credentials


@lru_cache()
def get_settings() -> Settings:
    return Settings()
