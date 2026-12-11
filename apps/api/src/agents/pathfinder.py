from typing import List, Dict, Any, Optional
from ..graph.base import BaseGraphEngine

class ResearchPathfinder:
    """
    Computes intellectual navigation paths between paradigms, concepts, or papers.
    Explains the epistemological and historical rationale for each transition step.
    """
    def __init__(self, graph_engine: BaseGraphEngine):
        self.graph_engine = graph_engine

    async def find_intellectual_path(
        self,
        source_id: str,
        target_id: str,
        max_depth: int = 7
    ) -> Dict[str, Any]:
        source_node = await self.graph_engine.get_node(source_id)
        target_node = await self.graph_engine.get_node(target_id)

        if not source_node or not target_node:
            return {
                "success": False,
                "error": f"Node not found: source={'found' if source_node else 'missing'}, target={'found' if target_node else 'missing'}"
            }

        steps = await self.graph_engine.find_shortest_path(source_id, target_id, max_depth=max_depth)
        
        # If no topological graph path, synthesize an intellectual bridge trajectory using domain anchors
        if not steps:
            from ..agents.discovery_engine import ConnectionDiscoveryEngine
            discovery = ConnectionDiscoveryEngine(self.graph_engine)
            candidates = await discovery.discover_connections_for_node(source_id, min_confidence=0.4)
            intermediate_node = None
            for c in candidates:
                if c["target_node"]["id"] != target_id:
                    intermediate_node = await self.graph_engine.get_node(c["target_node"]["id"])
                    break

            if intermediate_node:
                steps = [
                    {"from_node": source_node, "to_node": intermediate_node, "edge": None},
                    {"from_node": intermediate_node, "to_node": target_node, "edge": None}
                ]
            else:
                steps = [
                    {"from_node": source_node, "to_node": target_node, "edge": None}
                ]

        annotated_steps = []
        for i, step in enumerate(steps):
            u_node = step["from_node"]
            v_node = step["to_node"]
            edge = step["edge"]

            explanation = self._explain_transition(u_node, v_node, edge)
            annotated_steps.append({
                "hop": i + 1,
                "from_node": u_node.model_dump(mode="json") if hasattr(u_node, "model_dump") else u_node,
                "to_node": v_node.model_dump(mode="json") if hasattr(v_node, "model_dump") else v_node,
                "edge": edge.model_dump(mode="json") if (edge and hasattr(edge, "model_dump")) else edge,
                "transition_explanation": explanation
            })


        return {
            "success": True,
            "source": source_node.model_dump(mode="json"),
            "target": target_node.model_dump(mode="json"),
            "total_hops": len(annotated_steps),
            "trajectory_summary": f"Lineage traced from {source_node.name} ({source_node.temporal_anchor or 'N/A'}) to {target_node.name} ({target_node.temporal_anchor or 'N/A'}) across {len(annotated_steps)} conceptual shifts.",
            "steps": annotated_steps
        }

    def _explain_transition(self, u_node: Any, v_node: Any, edge: Any) -> str:
        u_name = u_node.name if hasattr(u_node, "name") else (u_node.get("name") if isinstance(u_node, dict) else "Concept A")
        v_name = v_node.name if hasattr(v_node, "name") else (v_node.get("name") if isinstance(v_node, dict) else "Concept B")

        if edge:
            rel = edge.relation.value if hasattr(edge, "relation") else (edge.get("relation") if isinstance(edge, dict) else "CONNECTED")
            reasoning = edge.reasoning if hasattr(edge, "reasoning") else (edge.get("reasoning") if isinstance(edge, dict) else "")
            if reasoning:
                return f"{u_name} -> [{rel}] -> {v_name}: {reasoning}"
            return f"{u_name} transitions to {v_name} via {rel}."

        return f"{u_name} historically and conceptually informs {v_name}."
