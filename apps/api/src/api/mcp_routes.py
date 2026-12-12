import json

from fastapi import APIRouter, Request, Response
from fastapi.responses import JSONResponse

from ..mcp.server import MCPServer

router = APIRouter(prefix="/api/mcp", tags=["MCP"])
mcp_server = MCPServer()


async def _handle(request: Request) -> Response:
    """
    MCP Streamable HTTP endpoint (JSON responses). Accepts a single JSON-RPC message
    or a batch; notifications get 202 with no body, as the transport requires.
    """
    try:
        body = await request.json()
    except json.JSONDecodeError:
        return JSONResponse({"jsonrpc": "2.0", "id": None, "error": {"code": -32700, "message": "Parse error"}}, status_code=400)

    if isinstance(body, list):
        responses = [r for r in [await mcp_server.handle_json_rpc(m) for m in body] if r is not None]
        return JSONResponse(responses) if responses else Response(status_code=202)

    response = await mcp_server.handle_json_rpc(body)
    return JSONResponse(response) if response is not None else Response(status_code=202)


@router.post("")
async def mcp_streamable_http(request: Request):
    return await _handle(request)


@router.post("/rpc")
async def handle_mcp_rpc(request: Request):
    return await _handle(request)


@router.get("")
async def mcp_get_stream():
    # This server never initiates messages, so it offers no server-to-client SSE stream
    return Response(status_code=405, headers={"Allow": "POST"})


@router.get("/tools")
async def list_mcp_tools():
    return {"tools": mcp_server.registry.get_tool_definitions()}
