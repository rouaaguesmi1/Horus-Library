from typing import List, Dict, Any
from ..graph.base import BaseGraphEngine
from ..ontology.edges import EdgeType

class ContradictionEngine:
    """
    Identifies scientific disputes, competing hypotheses, critiques, and theoretical counter-claims.
    Ensures scientific consensus is not falsely synthesized where healthy debate exists.
    """
    def __init__(self, graph_engine: BaseGraphEngine):
        self.graph_engine = graph_engine

    async def get_contradictions_and_debates(self, node_id: str) -> Dict[str, Any]:
        node = await self.graph_engine.get_node(node_id)
        if not node:
            return {"error": "Node not found"}

        # Find incoming and outgoing critiques, contradictions, and supports
        outgoing_edges = await self.graph_engine.list_edges(source_id=node_id, limit=100)
        incoming_edges = await self.graph_engine.list_edges(target_id=node_id, limit=100)

        supporting_items = []
        contradicting_items = []
        critique_items = []

        all_edges = outgoing_edges + incoming_edges
        for edge in all_edges:
            other_id = edge.target if edge.source == node_id else edge.source
            other_node = await self.graph_engine.get_node(other_id)
            if not other_node:
                continue

            item_data = {
                "entity": other_node.model_dump(mode="json"),
                "relation": edge.relation.value,
                "confidence": edge.confidence,
                "reasoning": edge.reasoning or "Identified via relationship graph",
                "epistemic_status": edge.epistemic_status.value
            }

            if edge.relation in {EdgeType.SUPPORTS}:
                supporting_items.append(item_data)
            elif edge.relation in {EdgeType.CONTRADICTS}:
                contradicting_items.append(item_data)
            elif edge.relation in {EdgeType.CRITIQUES}:
                critique_items.append(item_data)

        # Extract known limitations from node metadata
        limitations = node.metadata.get("limitations", [
            f"Computational scalability bounds noted in primary benchmarks.",
            f"Assumptions regarding stationary environment or i.i.d. distributions."
        ])

        open_questions = node.metadata.get("open_questions", [
            f"How does {node.name} generalize under out-of-distribution shifts?",
            f"What is the theoretical sample complexity lower bound?"
        ])

        return {
            "node": node.model_dump(mode="json"),
            "supporting_evidence": supporting_items,
            "contradictions": contradicting_items,
            "critiques": critique_items,
            "known_limitations": limitations,
            "open_questions": open_questions,
            "debate_intensity": "HIGH" if (contradicting_items or critique_items) else "MODERATE"
        }
