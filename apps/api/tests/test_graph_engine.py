import pytest
from pathlib import Path
import tempfile
from apps.api.src.graph.embedded_engine import EmbeddedGraphEngine
from apps.api.src.ontology.nodes import Node, NodeType
from apps.api.src.ontology.edges import Edge, EdgeType

@pytest.mark.asyncio
async def test_embedded_graph_operations():
    with tempfile.NamedTemporaryFile(suffix=".json", delete=False) as tmp:
        store_path = Path(tmp.name)

    try:
        engine = EmbeddedGraphEngine(storage_path=store_path)

        # Add nodes
        n1 = Node(
            id="test:cybernetics",
            type=NodeType.FIELD,
            name="Cybernetics",
            description="Control and feedback in systems",
            temporal_anchor=1948,
            domain="Cybernetics"
        )
        n2 = Node(
            id="test:rl",
            type=NodeType.SUBFIELD,
            name="Reinforcement Learning",
            description="Agent maximizing cumulative reward",
            temporal_anchor=1980,
            domain="Machine Learning"
        )
        await engine.add_node(n1)
        await engine.add_node(n2)

        # Add edge
        edge = Edge(
            id="e_cyb_rl",
            source="test:cybernetics",
            target="test:rl",
            relation=EdgeType.BRIDGES,
            confidence=0.9
        )
        await engine.add_edge(edge)

        # Retrieve neighborhood
        neighborhood = await engine.get_neighborhood("test:cybernetics", radius=1)
        assert len(neighborhood["nodes"]) == 2
        assert len(neighborhood["edges"]) == 1

        # Metrics
        metrics = await engine.compute_metrics()
        assert metrics["total_nodes"] == 2
        assert metrics["total_edges"] == 1
    finally:
        if store_path.exists():
            store_path.unlink()
