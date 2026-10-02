from fastapi import APIRouter, Query, HTTPException, Depends
from typing import Optional, List
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession
import uuid

from ..graph import get_graph_engine
from ..agents.discovery_engine import ConnectionDiscoveryEngine
from ..agents.contradiction_engine import ContradictionEngine
from ..db.database import get_db
from ..db.models import ConnectionFeedback
from ..ontology.edges import Edge, EdgeType
from ..ontology.epistemic import EpistemicStatus

router = APIRouter(prefix="/api/connections", tags=["Connections"])

class FeedbackRequest(BaseModel):
    edge_id: str
    action: str  # 'ACCEPT', 'REJECT', 'ADJUST_CONFIDENCE'
    adjusted_confidence: Optional[float] = None
    user_notes: Optional[str] = None

class CreateEdgeRequest(BaseModel):
    source_id: str
    target_id: str
    relation: EdgeType
    reasoning: str
    confidence: float = 0.8
    epistemic_status: EpistemicStatus = EpistemicStatus.USER_DEFINED

@router.get("/discover")
async def discover_connections(
    node_id: str,
    target_domain: Optional[str] = None,
    min_confidence: float = Query(default=0.5, ge=0.0, le=1.0)
):
    engine = get_graph_engine()
    discovery = ConnectionDiscoveryEngine(engine)
    candidates = await discovery.discover_connections_for_node(
        node_id=node_id,
        target_domain=target_domain,
        min_confidence=min_confidence
    )
    return {"candidates": candidates}

@router.get("/contradictions")
async def get_contradictions(node_id: str):
    engine = get_graph_engine()
    contradictions = ContradictionEngine(engine)
    return await contradictions.get_contradictions_and_debates(node_id)

@router.post("/feedback")
async def record_connection_feedback(req: FeedbackRequest, db: AsyncSession = Depends(get_db)):
    engine = get_graph_engine()
    edge = await engine.get_edge(req.edge_id)
    if not edge:
        raise HTTPException(status_code=404, detail="Edge not found")

    if req.action == "ACCEPT":
        edge.human_verified = True
        edge.verified_by = "researcher"
        edge.confidence = max(edge.confidence, 0.95)
        edge.epistemic_status = EpistemicStatus.VERIFIED
        await engine.add_edge(edge)
    elif req.action == "REJECT":
        edge.confidence = 0.05
        edge.epistemic_status = EpistemicStatus.SPECULATION
        await engine.add_edge(edge)
    elif req.action == "ADJUST_CONFIDENCE" and req.adjusted_confidence is not None:
        edge.confidence = req.adjusted_confidence
        await engine.add_edge(edge)

    # Record feedback in database
    fb_record = ConnectionFeedback(
        id=f"fb_{uuid.uuid4().hex[:8]}",
        edge_id=req.edge_id,
        action=req.action,
        adjusted_confidence=req.adjusted_confidence,
        user_notes=req.user_notes
    )
    db.add(fb_record)
    await db.commit()

    return {
        "status": "success",
        "action": req.action,
        "updated_edge": edge.model_dump(mode="json")
    }

@router.post("")
async def create_user_connection(req: CreateEdgeRequest):
    engine = get_graph_engine()
    edge_id = f"e_user_{req.source_id[:8]}_{req.relation.value.lower()}_{req.target_id[:8]}"
    new_edge = Edge(
        id=edge_id,
        source=req.source_id,
        target=req.target_id,
        relation=req.relation,
        epistemic_status=req.epistemic_status,
        confidence=req.confidence,
        reasoning=req.reasoning,
        human_verified=True,
        verified_by="researcher"
    )
    saved = await engine.add_edge(new_edge)
    return {"status": "created", "edge": saved.model_dump(mode="json")}
