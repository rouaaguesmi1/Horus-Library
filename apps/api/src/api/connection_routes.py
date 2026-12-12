import uuid
from typing import Optional, Literal

from fastapi import APIRouter, Query, HTTPException, Depends
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from ..graph import get_graph_engine
from ..agents.discovery_engine import ConnectionDiscoveryEngine
from ..agents.contradiction_engine import ContradictionEngine
from ..db.database import get_db
from ..db.models import ConnectionFeedback
from ..ontology.edges import Edge, EdgeType
from ..ontology.epistemic import EpistemicStatus, ProvenanceEvidence
from ..ontology.ids import make_edge_id

router = APIRouter(prefix="/api/connections", tags=["Connections"])


class FeedbackRequest(BaseModel):
    edge_id: str
    action: Literal["ACCEPT", "REJECT", "ADJUST_CONFIDENCE"]
    adjusted_confidence: Optional[float] = Field(default=None, ge=0.0, le=1.0)
    user_notes: Optional[str] = None


class CreateEdgeRequest(BaseModel):
    source_id: str
    target_id: str
    relation: EdgeType
    reasoning: str = Field(..., min_length=1)
    confidence: float = Field(default=0.8, ge=0.0, le=1.0)
    epistemic_status: EpistemicStatus = EpistemicStatus.USER_DEFINED
    # True when the researcher is accepting an AI-proposed candidate after review
    from_candidate: bool = False
    evidence: Optional[str] = None


@router.get("/discover")
async def discover_connections(
    node_id: str,
    target_domain: Optional[str] = None,
    min_confidence: float = Query(default=0.5, ge=0.0, le=1.0),
    limit: int = Query(default=12, ge=1, le=100)
):
    engine = get_graph_engine()
    if not await engine.get_node(node_id):
        raise HTTPException(status_code=404, detail="Node not found")
    discovery = ConnectionDiscoveryEngine(engine)
    candidates = await discovery.discover_connections_for_node(
        node_id=node_id,
        target_domain=target_domain,
        min_confidence=min_confidence
    )
    return {"candidates": candidates[:limit]}


@router.get("/contradictions")
async def get_contradictions(node_id: str):
    result = await ContradictionEngine(get_graph_engine()).get_contradictions_and_debates(node_id)
    if "error" in result:
        raise HTTPException(status_code=404, detail=result["error"])
    return result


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
    elif req.action == "REJECT":
        # Kept (not deleted) so the agent does not rediscover it; ignored by pathfinding
        edge.human_verified = True
        edge.verified_by = "researcher"
        edge.confidence = 0.05
        edge.epistemic_status = EpistemicStatus.SPECULATION
        edge.metadata["rejected"] = True
    elif req.action == "ADJUST_CONFIDENCE":
        if req.adjusted_confidence is None:
            raise HTTPException(status_code=422, detail="adjusted_confidence is required for ADJUST_CONFIDENCE")
        edge.confidence = req.adjusted_confidence
    if req.user_notes:
        edge.metadata["researcher_notes"] = req.user_notes
    await engine.add_edge(edge)

    db.add(ConnectionFeedback(
        id=f"fb_{uuid.uuid4().hex[:12]}",
        edge_id=req.edge_id,
        action=req.action,
        adjusted_confidence=req.adjusted_confidence,
        user_notes=req.user_notes
    ))
    await db.commit()

    return {"status": "success", "action": req.action, "updated_edge": edge.model_dump(mode="json")}


@router.post("")
async def create_user_connection(req: CreateEdgeRequest):
    engine = get_graph_engine()
    source = await engine.get_node(req.source_id)
    target = await engine.get_node(req.target_id)
    if not source or not target:
        raise HTTPException(status_code=404, detail="Source or target node not found")
    if req.source_id == req.target_id:
        raise HTTPException(status_code=422, detail="An edge must connect two different nodes")

    edge = Edge(
        id=make_edge_id(req.source_id, req.relation.value, req.target_id, prefix="e_user"),
        source=req.source_id,
        target=req.target_id,
        relation=req.relation,
        epistemic_status=req.epistemic_status,
        confidence=req.confidence,
        reasoning=req.reasoning,
        human_verified=True,
        verified_by="researcher",
        evidence=ProvenanceEvidence(
            source_title=source.name,
            source_id=source.id,
            excerpt_or_proof=req.evidence,
            reasoning=req.reasoning,
            discovered_by="connection_discovery_engine" if req.from_candidate else "researcher",
        ),
        metadata={"accepted_from_candidate": req.from_candidate},
    )
    saved = await engine.add_edge(edge)
    return {"status": "created", "edge": saved.model_dump(mode="json")}


@router.delete("/{edge_id}")
async def delete_connection(edge_id: str):
    if not await get_graph_engine().delete_edge(edge_id):
        raise HTTPException(status_code=404, detail="Edge not found")
    return {"status": "deleted", "edge_id": edge_id}
