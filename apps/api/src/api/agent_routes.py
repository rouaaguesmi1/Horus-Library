from fastapi import APIRouter, Query
from fastapi.responses import StreamingResponse
from typing import Optional
from ..graph import get_graph_engine
from ..agents.orchestrator import ResearchOrchestrator

router = APIRouter(prefix="/api/agent", tags=["Agent"])

@router.get("/stream")
async def stream_agent_investigation(
    query: str = Query(..., description="Research query or conceptual investigation goal"),
    domain: Optional[str] = Query(default=None, description="Optional domain focus")
):
    engine = get_graph_engine()
    orchestrator = ResearchOrchestrator(engine)

    return StreamingResponse(
        orchestrator.execute_investigation(query=query, domain_focus=domain),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no"
        }
    )
