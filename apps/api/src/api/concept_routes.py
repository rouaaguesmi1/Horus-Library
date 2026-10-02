from fastapi import APIRouter, HTTPException, Query
from typing import Optional, List
from ..graph import get_graph_engine
from ..ontology.nodes import NodeType
from ..ontology.edges import EdgeType

router = APIRouter(prefix="/api/concepts", tags=["Concepts"])

@router.get("")
async def list_concepts(
    domain: Optional[str] = None,
    limit: int = Query(default=50, le=200)
):
    engine = get_graph_engine()
    nodes = await engine.list_nodes(
        node_type=NodeType.CONCEPT,
        domain=domain,
        limit=limit
    )
    # Also include Mathematical Concepts and Algorithms
    math_nodes = await engine.list_nodes(node_type=NodeType.MATHEMATICAL_CONCEPT, domain=domain, limit=limit)
    algo_nodes = await engine.list_nodes(node_type=NodeType.ALGORITHM, domain=domain, limit=limit)
    arch_nodes = await engine.list_nodes(node_type=NodeType.ARCHITECTURE, domain=domain, limit=limit)
    cog_nodes = await engine.list_nodes(node_type=NodeType.COGNITIVE_CONCEPT, domain=domain, limit=limit)

    combined = nodes + math_nodes + algo_nodes + arch_nodes + cog_nodes
    return {"concepts": [c.model_dump(mode="json") for c in combined]}

@router.get("/{concept_id}")
async def get_concept_details(concept_id: str):
    engine = get_graph_engine()
    node = await engine.get_node(concept_id)
    if not node:
        raise HTTPException(status_code=404, detail="Concept not found")

    neighborhood = await engine.get_neighborhood(concept_id, radius=1)

    # Categorize relationships
    incoming_edges = await engine.list_edges(target_id=concept_id, limit=50)
    outgoing_edges = await engine.list_edges(source_id=concept_id, limit=50)

    math_bases = []
    cognitive_analogies = []
    papers = []
    extensions = []

    for edge in outgoing_edges:
        target_node = await engine.get_node(edge.target)
        if not target_node:
            continue
        if edge.relation == EdgeType.MATHEMATICAL_BASIS:
            math_bases.append({"node": target_node.model_dump(mode="json"), "reasoning": edge.reasoning})
        elif edge.relation == EdgeType.COGNITIVE_ANALOGY:
            cognitive_analogies.append({"node": target_node.model_dump(mode="json"), "reasoning": edge.reasoning})
        elif edge.relation in {EdgeType.EXTENDS, EdgeType.BUILDS_ON}:
            extensions.append({"node": target_node.model_dump(mode="json"), "relation": edge.relation.value})

    for edge in incoming_edges:
        source_node = await engine.get_node(edge.source)
        if not source_node:
            continue
        if source_node.type == NodeType.PAPER:
            papers.append({"paper": source_node.model_dump(mode="json"), "relation": edge.relation.value})

    return {
        "concept": node.model_dump(mode="json"),
        "mathematical_foundations": math_bases,
        "cognitive_analogies": cognitive_analogies,
        "key_papers": papers,
        "extensions_and_derivatives": extensions,
        "neighborhood": neighborhood
    }
