from typing import Dict, Any
from ..graph.base import BaseGraphEngine
from ..ontology.edges import EdgeType


class ContradictionEngine:
    """
    Identifies scientific disputes, competing hypotheses, critiques, and counter-claims.
    Ensures consensus is not falsely synthesized where healthy debate exists, and never
    fabricates limitations: only curated ones (node metadata) are reported as such.
    """
    def __init__(self, graph_engine: BaseGraphEngine):
        self.graph_engine = graph_engine

    async def get_contradictions_and_debates(self, node_id: str) -> Dict[str, Any]:
        node = await self.graph_engine.get_node(node_id)
        if not node:
            return {"error": "Node not found"}

        outgoing_edges = await self.graph_engine.list_edges(source_id=node_id, limit=None)
        incoming_edges = await self.graph_engine.list_edges(target_id=node_id, limit=None)

        supporting_items, contradicting_items, critique_items = [], [], []

        for edge in outgoing_edges + incoming_edges:
            if edge.metadata.get("rejected"):
                continue
            outgoing = edge.source == node_id
            other_node = await self.graph_engine.get_node(edge.target if outgoing else edge.source)
            if not other_node:
                continue

            item_data = {
                "entity": other_node.model_dump(mode="json"),
                "edge_id": edge.id,
                "relation": edge.relation.value,
                # 'outgoing': this node critiques/supports the other; 'incoming': the reverse
                "direction": "outgoing" if outgoing else "incoming",
                "confidence": edge.confidence,
                "reasoning": edge.reasoning or "Recorded in the relationship graph without a written rationale.",
                "epistemic_status": edge.epistemic_status.value
            }

            if edge.relation == EdgeType.SUPPORTS:
                supporting_items.append(item_data)
            elif edge.relation == EdgeType.CONTRADICTS:
                contradicting_items.append(item_data)
            elif edge.relation == EdgeType.CRITIQUES:
                critique_items.append(item_data)

        disputes = len(contradicting_items) + len(critique_items)
        open_questions = node.metadata.get("open_questions") or []

        return {
            "node": node.model_dump(mode="json"),
            "supporting_evidence": supporting_items,
            "contradictions": contradicting_items,
            "critiques": critique_items,
            "known_limitations": node.metadata.get("limitations") or [],
            "open_questions": open_questions,
            # Generic research prompts, clearly separated from curated knowledge
            "suggested_inquiries": [] if open_questions else [
                f"What empirical results challenge {node.name}?",
                f"Which later work revised or superseded {node.name}?",
            ],
            "debate_intensity": "HIGH" if disputes >= 2 else ("MODERATE" if disputes == 1 else "NONE_RECORDED")
        }
