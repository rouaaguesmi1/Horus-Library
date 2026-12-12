from typing import List, Dict, Any, Optional
from ..graph.base import BaseGraphEngine
from ..ontology.nodes import Node
from ..ontology.edges import Edge

# How each relation reads when narrating a hop, in the edge's own direction
_RELATION_PHRASES = {
    "CITES": "cites",
    "EXTENDS": "extends",
    "BUILDS_ON": "builds on",
    "INSPIRED_BY": "was inspired by",
    "CRITIQUES": "critiques",
    "CONTRADICTS": "contradicts",
    "SUPPORTS": "supports",
    "INTRODUCES": "introduces",
    "FORMALIZES": "formalizes",
    "GENERALIZES": "generalizes",
    "SPECIALIZES": "specializes",
    "USES": "uses",
    "APPLIES": "applies",
    "DERIVES_FROM": "derives from",
    "MATHEMATICAL_BASIS": "provides the mathematical basis for",
    "COGNITIVE_ANALOGY": "is a cognitive analogue of",
    "BIOLOGICAL_INSPIRATION": "biologically inspired",
    "BRIDGES": "bridges to",
    "REDISCOVERS": "rediscovers",
    "AUTHORED_BY": "was authored by",
    "MENTIONS": "mentions",
    "CONCEPTUAL_RELATION": "is conceptually related to",
    "ALGORITHMIC_RELATION": "is algorithmically related to",
    "RELATED_TO": "is related to",
    "PROPOSES": "proposes",
    "EXPLAINS": "explains",
    "IMPLEMENTS": "implements",
    "TESTED_ON": "was tested on",
    "USES_DATASET": "uses the dataset",
    "USES_METHOD": "uses the method",
    "EVALUATES": "evaluates",
    "MEASURES": "measures",
    "HYPOTHESIZES": "hypothesizes",
    "TEMPORALLY_PRECEDES": "precedes",
    "INDEPENDENTLY_DEVELOPED": "was developed independently of",
    "REIMPLEMENTS": "reimplements",
    "AFFILIATED_WITH": "is affiliated with",
}


class ResearchPathfinder:
    """
    Computes intellectual navigation paths between paradigms, concepts, or papers and
    explains each transition from the evidence stored on the connecting edge.

    Only real graph edges form a path. When none exists, the result says so and may
    offer a clearly labelled, unverified bridge hypothesis instead of inventing a lineage.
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
            missing = [label for label, n in (("source", source_node), ("target", target_node)) if not n]
            return {"success": False, "error": f"Node not found: {', '.join(missing)}"}

        if source_id == target_id:
            return {"success": False, "error": "Source and target are the same node."}

        steps = await self.graph_engine.find_shortest_path(source_id, target_id, max_depth=max_depth)
        if not steps:
            return {
                "success": False,
                "source": source_node.model_dump(mode="json"),
                "target": target_node.model_dump(mode="json"),
                "message": (
                    f"No documented lineage within {max_depth} hops connects {source_node.name} "
                    f"to {target_node.name}. Harvest more literature or run an agent investigation to grow the graph."
                ),
                "hypothesis": await self._bridge_hypothesis(source_node, target_node),
            }

        annotated_steps = []
        path_confidence = 1.0
        for i, step in enumerate(steps):
            u_node: Node = step["from_node"]
            v_node: Node = step["to_node"]
            edge: Optional[Edge] = step["edge"]
            if edge:
                path_confidence *= edge.confidence
            annotated_steps.append({
                "hop": i + 1,
                "from_node": u_node.model_dump(mode="json"),
                "to_node": v_node.model_dump(mode="json"),
                "edge": edge.model_dump(mode="json") if edge else None,
                "traversed_against_direction": bool(edge and edge.source != u_node.id),
                "transition_explanation": self._explain_transition(u_node, v_node, edge)
            })

        statuses = {s["edge"]["epistemic_status"] for s in annotated_steps if s["edge"]}
        return {
            "success": True,
            "source": source_node.model_dump(mode="json"),
            "target": target_node.model_dump(mode="json"),
            "total_hops": len(annotated_steps),
            "path_confidence": round(path_confidence, 3),
            "contains_unverified_links": bool(statuses & {"HYPOTHESIS", "SPECULATION"}),
            "trajectory_summary": (
                f"Lineage traced from {source_node.name} ({source_node.temporal_anchor or 'n.d.'}) to "
                f"{target_node.name} ({target_node.temporal_anchor or 'n.d.'}) across {len(annotated_steps)} "
                f"documented relationship{'s' if len(annotated_steps) != 1 else ''} "
                f"(combined confidence {round(path_confidence * 100)}%)."
            ),
            "steps": annotated_steps
        }

    async def _bridge_hypothesis(self, source: Node, target: Node) -> Optional[Dict[str, Any]]:
        """Suggest the node most similar to both endpoints as a candidate bridge (unverified)."""
        from .discovery_engine import ConnectionDiscoveryEngine
        discovery = ConnectionDiscoveryEngine(self.graph_engine)
        from_source = {c["target_node"]["id"]: c for c in await discovery.discover_connections_for_node(source.id, min_confidence=0.4)}
        from_target = {c["target_node"]["id"]: c for c in await discovery.discover_connections_for_node(target.id, min_confidence=0.4)}
        shared = [nid for nid in from_source if nid in from_target and nid not in (source.id, target.id)]
        if not shared:
            return None
        best = max(shared, key=lambda nid: from_source[nid]["confidence"] * from_target[nid]["confidence"])
        return {
            "epistemic_status": "HYPOTHESIS",
            "bridge_node": from_source[best]["target_node"],
            "confidence": round(from_source[best]["confidence"] * from_target[best]["confidence"], 3),
            "reasoning": (
                f"Unverified suggestion: '{from_source[best]['target_node']['name']}' shares vocabulary and "
                f"mechanisms with both endpoints. No documented relationship links them yet."
            ),
        }

    def _explain_transition(self, u_node: Node, v_node: Node, edge: Optional[Edge]) -> str:
        if not edge:
            return f"{u_node.name} is adjacent to {v_node.name} in the graph."

        rel = edge.relation.value
        phrase = _RELATION_PHRASES.get(rel, rel.replace("_", " ").lower())
        src, dst = (u_node, v_node) if edge.source == u_node.id else (v_node, u_node)
        statement = f"{src.name} {phrase} {dst.name}"
        if edge.reasoning:
            statement += f". {edge.reasoning}"
        if edge.epistemic_status.value in ("HYPOTHESIS", "SPECULATION"):
            statement += f" [{edge.epistemic_status.value}: not yet verified]"
        return statement
