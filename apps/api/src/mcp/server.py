import json
from typing import Dict, Any, Optional

from .tools import MCPToolRegistry, ToolError
from ..graph import get_graph_engine
from ..core.config import settings

SUPPORTED_PROTOCOL_VERSIONS = ("2025-06-18", "2025-03-26", "2024-11-05")


class MCPServer:
    """Model Context Protocol (JSON-RPC 2.0) request handler, transport-independent."""

    def __init__(self):
        self.registry = MCPToolRegistry(get_graph_engine())

    @staticmethod
    def _result(req_id, result: Dict[str, Any]) -> Dict[str, Any]:
        return {"jsonrpc": "2.0", "id": req_id, "result": result}

    @staticmethod
    def _error(req_id, code: int, message: str) -> Dict[str, Any]:
        return {"jsonrpc": "2.0", "id": req_id, "error": {"code": code, "message": message}}

    async def handle_json_rpc(self, request: Any) -> Optional[Dict[str, Any]]:
        """Handle one JSON-RPC message. Returns None for notifications (no response is sent)."""
        if not isinstance(request, dict) or request.get("jsonrpc") != "2.0" or "method" not in request:
            return self._error(request.get("id") if isinstance(request, dict) else None, -32600, "Invalid Request")

        req_id = request.get("id")
        method = request["method"]
        params = request.get("params") or {}
        is_notification = "id" not in request

        if method.startswith("notifications/"):
            return None

        if method == "initialize":
            requested = params.get("protocolVersion")
            version = requested if requested in SUPPORTED_PROTOCOL_VERSIONS else SUPPORTED_PROTOCOL_VERSIONS[0]
            return self._result(req_id, {
                "protocolVersion": version,
                "serverInfo": {"name": "horus-library", "version": settings.APP_VERSION},
                "capabilities": {"tools": {"listChanged": False}},
                "instructions": (
                    "Horus Library is a research knowledge graph of papers, concepts, people and their "
                    "intellectual lineage. Start with paper_search to get node IDs. Relationships carry an "
                    "epistemic status: VERIFIED and INFERRED are documented; HYPOTHESIS and SPECULATION are "
                    "unverified and must be presented as such."
                ),
            })

        if method == "ping":
            return self._result(req_id, {})

        if method == "tools/list":
            return self._result(req_id, {"tools": self.registry.get_tool_definitions()})

        if method == "tools/call":
            name = params.get("name")
            try:
                data = await self.registry.execute_tool(name, params.get("arguments") or {})
                text = json.dumps(data, default=str, ensure_ascii=False, indent=1)
                return self._result(req_id, {"content": [{"type": "text", "text": text}], "isError": False})
            except ToolError as e:
                return self._result(req_id, {"content": [{"type": "text", "text": str(e)}], "isError": True})
            except Exception as e:
                return self._result(req_id, {"content": [{"type": "text", "text": f"Tool '{name}' failed: {e}"}], "isError": True})

        if is_notification:
            return None
        return self._error(req_id, -32601, f"Method '{method}' not found")
