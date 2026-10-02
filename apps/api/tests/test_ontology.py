import pytest
from apps.api.src.ontology.nodes import Node, NodeType
from apps.api.src.ontology.edges import Edge, EdgeType
from apps.api.src.ontology.epistemic import EpistemicStatus, ProvenanceEvidence

def test_node_creation():
    node = Node(
        id="concept:test_entropy",
        type=NodeType.MATHEMATICAL_CONCEPT,
        name="Information Entropy",
        description="Measure of uncertainty",
        temporal_anchor=1948,
        domain="Information Theory",
        epistemic_status=EpistemicStatus.VERIFIED,
        confidence=1.0
    )
    assert node.id == "concept:test_entropy"
    assert node.type == NodeType.MATHEMATICAL_CONCEPT
    assert node.temporal_anchor == 1948

def test_edge_provenance():
    edge = Edge(
        id="e_test_1",
        source="paper:shannon_1948",
        target="concept:test_entropy",
        relation=EdgeType.INTRODUCES,
        epistemic_status=EpistemicStatus.VERIFIED,
        confidence=0.99,
        reasoning="Shannon formulated entropy in 1948.",
        evidence=ProvenanceEvidence(
            source_title="A Mathematical Theory of Communication",
            source_id="paper:shannon_1948",
            reasoning="Equation H = -sum p log p appears in section 6."
        )
    )
    assert edge.relation == EdgeType.INTRODUCES
    assert edge.evidence is not None
    assert "Shannon" in edge.reasoning
