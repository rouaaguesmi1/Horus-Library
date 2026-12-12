from typing import Optional

from fastapi import APIRouter, Query, Depends
from fastapi.responses import StreamingResponse
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from ..graph import get_graph_engine
from ..agents.orchestrator import ResearchOrchestrator
from ..db.database import get_db
from ..db.models import AgentRun
from .. import llm

router = APIRouter(prefix="/api/agent", tags=["Agent"])


@router.get("/stream")
async def stream_agent_investigation(
    query: str = Query(..., min_length=2, description="Research query or conceptual investigation goal"),
    domain: Optional[str] = Query(default=None, description="Optional domain focus"),
    save_note: bool = Query(default=True, description="Save the synthesis as an AI-generated note")
):
    orchestrator = ResearchOrchestrator(get_graph_engine())
    return StreamingResponse(
        orchestrator.execute_investigation(query=query, domain_focus=domain, persist_note=save_note),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no"
        }
    )


@router.get("/status")
async def agent_status():
    return {"llm_provider": llm.provider_name(), "llm_enabled": llm.is_enabled()}


@router.get("/runs")
async def list_agent_runs(limit: int = Query(default=20, ge=1, le=200), db: AsyncSession = Depends(get_db)):
    runs = (await db.execute(select(AgentRun).order_by(AgentRun.created_at.desc()).limit(limit))).scalars().all()
    return {"runs": [{
        "run_id": r.run_id,
        "query": r.task_description,
        "status": r.status,
        "outputs": r.outputs,
        "error": r.error_message,
        "created_at": r.created_at.isoformat() if r.created_at else None,
        "completed_at": r.completed_at.isoformat() if r.completed_at else None,
    } for r in runs]}
