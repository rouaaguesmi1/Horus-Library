import uuid
from collections import Counter
from typing import Optional, List

from fastapi import APIRouter, Query, HTTPException
from pydantic import BaseModel, Field

from ..graph import get_graph_engine
from ..ontology.nodes import Node, NodeType
from ..ontology.epistemic import EpistemicStatus

router = APIRouter(prefix="/api/graph", tags=["Graph"])


class PathRequest(BaseModel):
    source_id: str
    target_id: str
    max_depth: int = Field(default=6, ge=1, le=10)


class BridgeRequest(BaseModel):
    domain_a: str
    domain_b: str
    top_k: int = Field(default=10, ge=1, le=50)


class CreateNodeRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=300)
    type: NodeType = NodeType.CONCEPT
    domain: str = "Deep Learning"
    description: str = ""
    temporal_anchor: Optional[int] = Field(default=None, ge=-3000, le=2100)
    subfields: List[str] = []


@router.get("")
async def get_graph(
    domain: Optional[str] = None,
    node_type: Optional[NodeType] = None,
    year_min: Optional[int] = None,
    year_max: Optional[int] = None,
    limit: int = Query(default=500, ge=1, le=5000)
):
    engine = get_graph_engine()
    metrics = await engine.compute_metrics()
    nodes = await engine.list_nodes(
        node_type=node_type,
        domain=domain,
        year_min=year_min,
        year_max=year_max,
        limit=100000
    )
    # When the graph is larger than the limit, keep the most central entities
    if len(nodes) > limit:
        nodes = sorted(nodes, key=lambda n: n.pagerank or 0.0, reverse=True)[:limit]

    node_ids = {n.id for n in nodes}
    edges = [e for e in await engine.list_edges(limit=None) if e.source in node_ids and e.target in node_ids]

    return {
        "nodes": [n.model_dump(mode="json") for n in nodes],
        "edges": [e.model_dump(mode="json") for e in edges],
        "metrics": metrics,
        "truncated": metrics.get("total_nodes", 0) > len(nodes) and not (domain or node_type or year_min or year_max)
    }


@router.get("/stats")
async def get_graph_stats():
    return await get_graph_engine().compute_metrics()


@router.get("/domains")
async def list_domains():
    """Domains present in the graph, most populated first."""
    nodes = await get_graph_engine().list_nodes(limit=100000)
    counts = Counter(n.domain for n in nodes if n.domain and n.type != NodeType.NOTE)
    return {"domains": [{"name": d, "count": c} for d, c in counts.most_common()]}


@router.get("/nodes/{node_id}")
async def get_node(node_id: str):
    node = await get_graph_engine().get_node(node_id)
    if not node:
        raise HTTPException(status_code=404, detail="Node not found")
    return {"node": node.model_dump(mode="json")}


@router.post("/nodes")
async def create_node(req: CreateNodeRequest):
    engine = get_graph_engine()
    node_id = f"{req.type.value.lower()}:{uuid.uuid4().hex[:12]}"
    new_node = Node(
        id=node_id,
        name=req.name.strip(),
        type=req.type,
        domain=req.domain,
        description=req.description or f"Entity added by the researcher in {req.domain}.",
        temporal_anchor=req.temporal_anchor,
        subfields=req.subfields or [req.domain],
        epistemic_status=EpistemicStatus.USER_DEFINED,
        confidence=1.0
    )
    saved = await engine.add_node(new_node)
    await engine.compute_metrics()
    return {"status": "created", "node": saved.model_dump(mode="json")}


@router.delete("/nodes/{node_id}")
async def delete_node(node_id: str):
    if not await get_graph_engine().delete_node(node_id):
        raise HTTPException(status_code=404, detail="Node not found")
    return {"status": "deleted", "node_id": node_id}


@router.get("/neighborhood/{node_id}")
async def get_node_neighborhood(
    node_id: str,
    radius: int = Query(default=1, ge=1, le=3)
):
    engine = get_graph_engine()
    if not await engine.get_node(node_id):
        raise HTTPException(status_code=404, detail="Node not found")
    return await engine.get_neighborhood(node_id=node_id, radius=radius)


@router.post("/path")
async def get_intellectual_path(req: PathRequest):
    from ..agents.pathfinder import ResearchPathfinder
    return await ResearchPathfinder(get_graph_engine()).find_intellectual_path(
        req.source_id, req.target_id, max_depth=req.max_depth
    )


@router.post("/bridges")
async def get_cross_domain_bridges(req: BridgeRequest):
    bridges = await get_graph_engine().find_cross_domain_bridges(req.domain_a, req.domain_b, top_k=req.top_k)
    return {"domain_a": req.domain_a, "domain_b": req.domain_b, "bridges": bridges}
