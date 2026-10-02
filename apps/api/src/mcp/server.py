from typing import Dict, Any
from .tools import MCPToolRegistry
from ..graph import get_graph_engine

class MCPServer:
    """Implements Model Context Protocol JSON-RPC 2.0 interface."""

    def __init__(self):
        self.graph_engine = get_graph_engine()
        self.registry = MCPToolRegistry(self.graph_engine)

    async def handle_json_rpc(self, request: Dict[str, Any]) -> Dict[str, Any]:
        req_id = request.get("id")
        method = request.get("method")
        params = request.get("params", {})

        if method == "initialize":
            return {
                "jsonrpc": "2.0",
                "id": req_id,
                "result": {
                    "protocolVersion": "2024-11-05",
                    "serverInfo": {
                        "name": "Horus-Scientific-MCP-Server",
                        "version": "1.0.0"
                    },
                    "capabilities": {
                        "tools": {"listChanged": False}
                    }
                }
            }

        elif method == "tools/list":
            tools = self.registry.get_tool_definitions()
            return {
                "jsonrpc": "2.0",
                "id": req_id,
                "result": {"tools": tools}
            }

        elif method == "tools/call":
            tool_name = params.get("name")
            arguments = params.get("arguments", {})
            try:
                res = await self.registry.execute_tool(tool_name, arguments)
                return {
                    "jsonrpc": "2.0",
                    "id": req_id,
                    "result": {
                        "content": [
                            {"type": "text", "text": str(res)}
                        ],
                        "structured_data": res
                    }
                }
            except Exception as e:
                return {
                    "jsonrpc": "2.0",
                    "id": req_id,
                    "error": {
                        "code": -32603,
                        "message": str(e)
                    }
                }

        elif method == "ping":
            return {"jsonrpc": "2.0", "id": req_id, "result": "pong"}

        return {
            "jsonrpc": "2.0",
            "id": req_id,
            "error": {
                "code": -32601,
                "message": f"Method '{method}' not found"
            }
        }
