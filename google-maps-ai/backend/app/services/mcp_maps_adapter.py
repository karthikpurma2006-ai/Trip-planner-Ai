import logging
from typing import Any, Dict, Optional, Tuple

from app.core.config import get_settings

logger = logging.getLogger(__name__)

# Official Google Maps Experience agent tools MCP server reference:
# https://developers.google.com/maps/ai/maps-experience-agent-tools/reference/mcp
OFFICIAL_MAPS_MCP_URL = "https://mapstools.googleapis.com/mcp"
OFFICIAL_MAPS_MCP_TOOLS = {
    "search_places",
    "search_along_route",
    "compute_routes",
    "lookup_weather",
    "resolve_names",
    "resolve_maps_urls",
}


class GoogleMapsMCPAdapter:
    """
    Google Maps MCP Adapter for Google ADK (MCPToolset).
    Connects to the official Maps Experience agent tools MCP endpoint
    (https://mapstools.googleapis.com/mcp) via Streamable HTTP using X-Goog-Api-Key,
    or falls back to direct Google Maps Platform REST APIs / DemoMapsProvider.
    Never simulates a successful MCP connection when credentials or network are unavailable.
    """

    def __init__(self) -> None:
        self.settings = get_settings()

    def status(self) -> Dict[str, Any]:
        enabled = self.settings.GOOGLE_MAPS_MCP_ENABLED
        has_key = self.settings.has_maps_credentials
        transport = self.settings.GOOGLE_MAPS_MCP_TRANSPORT.lower().strip()
        endpoint = self.settings.GOOGLE_MAPS_MCP_URL or OFFICIAL_MAPS_MCP_URL
        configured = bool(enabled and has_key)
        return {
            "enabled": enabled,
            "configured": configured,
            "transport": transport,
            "endpoint": endpoint if transport in ("streamable_http", "sse") else self.settings.GOOGLE_MAPS_MCP_COMMAND,
            "has_maps_key": has_key,
            "mode": "mcp_configured" if configured else "direct_rest_or_demo",
            "docs_url": "https://developers.google.com/maps/ai/maps-experience-agent-tools/reference/mcp",
        }

    async def build_adk_mcp_toolset(self) -> Tuple[Optional[Any], Optional[Any]]:
        """
        Initialize an ADK MCPToolset for Google Maps when explicitly enabled and configured.
        Returns (toolset, None) on success or (None, None) when disabled/unavailable.
        """
        if not self.settings.GOOGLE_MAPS_MCP_ENABLED:
            return None, None
        server_key = self.settings.effective_maps_server_key
        if not server_key:
            logger.warning(
                "GOOGLE_MAPS_MCP_ENABLED=true but GOOGLE_MAPS_SERVER_API_KEY is missing; "
                "using direct MapsProvider fallback."
            )
            return None, None

        try:
            from google.adk.tools.mcp_tool.mcp_toolset import MCPToolset
            from google.adk.tools.mcp_tool.mcp_session_manager import (
                SseConnectionParams,
                StdioConnectionParams,
                StreamableHTTPConnectionParams,
            )
            from mcp import StdioServerParameters

            transport = self.settings.GOOGLE_MAPS_MCP_TRANSPORT.lower().strip()
            endpoint = (self.settings.GOOGLE_MAPS_MCP_URL or OFFICIAL_MAPS_MCP_URL).strip()

            if transport == "streamable_http":
                conn_params = StreamableHTTPConnectionParams(
                    url=endpoint,
                    headers={"X-Goog-Api-Key": server_key},
                )
            elif transport == "sse":
                conn_params = SseConnectionParams(
                    url=endpoint,
                    headers={"X-Goog-Api-Key": server_key},
                )
            else:
                args = [a.strip() for a in self.settings.GOOGLE_MAPS_MCP_ARGS.split(",") if a.strip()]
                conn_params = StdioConnectionParams(
                    server_params=StdioServerParameters(
                        command=self.settings.GOOGLE_MAPS_MCP_COMMAND,
                        args=args,
                        env={"GOOGLE_MAPS_API_KEY": server_key},
                    )
                )

            toolset = MCPToolset(
                connection_params=conn_params,
                tool_filter=lambda tool, _ctx=None: getattr(tool, "name", "") in OFFICIAL_MAPS_MCP_TOOLS,
            )
            return toolset, None
        except Exception as exc:
            logger.warning("Google Maps MCP initialization unavailable (%s); continuing with direct MapsProvider tools.", exc)
            return None, None
