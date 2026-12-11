from fastapi import APIRouter, Query, HTTPException
from typing import Optional, List
from pydantic import BaseModel
from ..graph import get_graph_engine
from ..ontology.nodes import NodeType
from ..ontology.edges import EdgeType

router = APIRouter(prefix="/api/graph", tags=["Graph"])

class PathRequest(BaseModel):
    source_id: str
    target_id: str
    max_depth: int = 6

class BridgeRequest(BaseModel):
    domain_a: str
    domain_b: str
    top_k: int = 10

@router.get("")
async def get_graph(
    domain: Optional[str] = None,
    node_type: Optional[NodeType] = None,
    year_min: Optional[int] = None,
    year_max: Optional[int] = None,
    limit: int = Query(default=200, le=1000)
):
    engine = get_graph_engine()
    nodes = await engine.list_nodes(
        node_type=node_type,
        domain=domain,
        year_min=year_min,
        year_max=year_max,
        limit=limit
    )
    node_ids = {n.id for n in nodes}
    edges = await engine.list_edges(limit=500)
    filtered_edges = [e for e in edges if e.source in node_ids and e.target in node_ids]

    metrics = await engine.compute_metrics()
    return {
        "nodes": [n.model_dump(mode="json") for n in nodes],
        "edges": [e.model_dump(mode="json") for e in filtered_edges],
        "metrics": metrics
    }

@router.get("/neighborhood/{node_id}")
async def get_node_neighborhood(
    node_id: str,
    radius: int = Query(default=1, le=3)
):
    engine = get_graph_engine()
    node = await engine.get_node(node_id)
    if not node:
        raise HTTPException(status_code=404, detail="Node not found")
    return await engine.get_neighborhood(node_id=node_id, radius=radius)

@router.post("/path")
async def get_intellectual_path(req: PathRequest):
    engine = get_graph_engine()
    from ..agents.pathfinder import ResearchPathfinder
    pathfinder = ResearchPathfinder(engine)
    res = await pathfinder.find_intellectual_path(req.source_id, req.target_id, max_depth=req.max_depth)
    return res

@router.post("/bridges")
async def get_cross_domain_bridges(req: BridgeRequest):
    engine = get_graph_engine()
    bridges = await engine.find_cross_domain_bridges(req.domain_a, req.domain_b, top_k=req.top_k)
    return {"domain_a": req.domain_a, "domain_b": req.domain_b, "bridges": bridges}

class CreateNodeRequest(BaseModel):
    name: str
    type: str = "Concept"
    domain: str = "Deep Learning"
    description: str = ""
    temporal_anchor: Optional[int] = 2024
    subfields: List[str] = []

@router.post("/nodes")
async def create_node(req: CreateNodeRequest):
    engine = get_graph_engine()
    from ..ontology.nodes import Node, NodeType
    from ..ontology.epistemic import EpistemicStatus
    import uuid

    clean_type = NodeType.CONCEPT
    try:
        clean_type = NodeType(req.type)
    except Exception:
        pass

    node_id = f"{clean_type.value.lower()}:{uuid.uuid4().hex[:8]}"
    new_node = Node(
        id=node_id,
        name=req.name,
        type=clean_type,
        domain=req.domain,
        description=req.description or f"Scholarly entity representing {req.name} in {req.domain}.",
        temporal_anchor=req.temporal_anchor,
        subfields=req.subfields or [req.domain],
        epistemic_status=EpistemicStatus.USER_DEFINED,
        confidence=1.0
    )
    saved = await engine.add_node(new_node)
    await engine.compute_metrics()
    return {"status": "created", "node": saved.model_dump(mode="json")}

@router.get("/stats")
async def get_graph_stats():
    engine = get_graph_engine()
    return await engine.compute_metrics()

