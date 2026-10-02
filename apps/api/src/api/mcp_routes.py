from fastapi import APIRouter, Request
from ..mcp.server import MCPServer

router = APIRouter(prefix="/api/mcp", tags=["MCP"])
mcp_server = MCPServer()

@router.post("/rpc")
async def handle_mcp_rpc(request: Request):
    body = await request.json()
    response = await mcp_server.handle_json_rpc(body)
    return response

@router.get("/tools")
async def list_mcp_tools():
    return {"tools": mcp_server.registry.get_tool_definitions()}
