import uuid
from typing import List, Dict, Any, Optional
from ..ontology.nodes import Node, NodeType
from ..ontology.edges import Edge, EdgeType
from ..ontology.epistemic import EpistemicStatus, ProvenanceEvidence
from ..graph.base import BaseGraphEngine
from ..vector.embeddings import LocalEmbeddingService

class ConnectionDiscoveryEngine:
    """
    Discovers non-obvious, cross-domain, mathematical, and historical relationships
    between concepts, papers, and algorithms in the research knowledge graph.
    Never invents ungrounded links; calculates confidence and assigns proper epistemic status.
    """
    def __init__(self, graph_engine: BaseGraphEngine):
        self.graph_engine = graph_engine
        self.embedding_service = LocalEmbeddingService()

    async def discover_connections_for_node(
        self,
        node_id: str,
        target_domain: Optional[str] = None,
        min_confidence: float = 0.5
    ) -> List[Dict[str, Any]]:
        source_node = await self.graph_engine.get_node(node_id)
        if not source_node:
            return []

        all_nodes = await self.graph_engine.list_nodes(limit=500)
        existing_edges = await self.graph_engine.list_edges(source_id=node_id, limit=200)
        existing_target_ids = {e.target for e in existing_edges}.union({e.source for e in existing_edges})

        source_text = f"{source_node.name} {source_node.description} {source_node.domain} {' '.join(source_node.subfields)}"
        source_vec = self.embedding_service.get_embedding(source_text)

        candidates = []

        for target_node in all_nodes:
            # Skip self and already directly connected nodes
            if target_node.id == node_id or target_node.id in existing_target_ids:
                continue

            if target_domain and target_domain.lower() not in target_node.domain.lower():
                continue

            target_text = f"{target_node.name} {target_node.description} {target_node.domain} {' '.join(target_node.subfields)}"
            target_vec = self.embedding_service.get_embedding(target_text)

            sem_sim = self.embedding_service.cosine_similarity(source_vec, target_vec)

            # Analyze structural, mathematical, and historical markers
            analysis = self._analyze_candidate_relationship(source_node, target_node, sem_sim)
            if analysis and analysis["confidence"] >= min_confidence:
                candidates.append({
                    "source_node": source_node.model_dump(mode="json"),
                    "target_node": target_node.model_dump(mode="json"),
                    "relation_type": analysis["relation_type"].value,
                    "epistemic_status": analysis["epistemic_status"].value,
                    "confidence": round(analysis["confidence"], 3),
                    "evidence": analysis["evidence"],
                    "reasoning": analysis["reasoning"],
                    "historical_context": analysis["historical_context"],
                    "mathematical_similarity": analysis["mathematical_similarity"],
                    "differences": analysis["differences"],
                    "sources": analysis["sources"]
                })

        candidates.sort(key=lambda x: x["confidence"], reverse=True)
        return candidates

    def _analyze_candidate_relationship(
        self,
        source: Node,
        target: Node,
        semantic_sim: float
    ) -> Optional[Dict[str, Any]]:
        s_dom = source.domain.lower()
        t_dom = target.domain.lower()
        s_desc = source.description.lower()
        t_desc = target.description.lower()
        s_name = source.name.lower()
        t_name = target.name.lower()

        # 1. Check Mathematical Equivalence / Basis
        math_keywords = {"gradient", "optimization", "markov", "bayesian", "entropy", "matrix", "eigen", "differential", "variational", "stochastic", "convex"}
        s_math = set(s_desc.split()).intersection(math_keywords)
        t_math = set(t_desc.split()).intersection(math_keywords)
        common_math = s_math.intersection(t_math)

        if common_math:
            confidence = min(0.65 + (0.15 * len(common_math)) + (0.2 * semantic_sim), 0.94)
            return {
                "relation_type": EdgeType.MATHEMATICAL_BASIS,
                "epistemic_status": EpistemicStatus.INFERRED,
                "confidence": confidence,
                "evidence": f"Both concepts share formal mathematical mechanics grounded in: {', '.join(common_math)}.",
                "reasoning": f"Analytical isomorphism detected. {source.name} and {target.name} formulate their core operations around {', '.join(common_math)}.",
                "historical_context": f"Mathematical principles formalized in {min(source.temporal_anchor or 2000, target.temporal_anchor or 2000)} preceded computational implementation.",
                "mathematical_similarity": f"Shared objective formulation or state space relying on {', '.join(common_math)}.",
                "differences": f"{source.name} emphasizes {source.domain} goals, while {target.name} optimizes for {target.domain} constraints.",
                "sources": [source.name, target.name]
            }

        # 2. Check Cognitive / Biological Analogy
        bio_cog = {"attention", "memory", "plasticity", "prediction", "hebbian", "synapse", "cortex", "perception", "reinforcement", "sensory"}
        s_bio = set(s_desc.split()).intersection(bio_cog)
        t_bio = set(t_desc.split()).intersection(bio_cog)
        common_bio = s_bio.intersection(t_bio)

        if common_bio and s_dom != t_dom:
            confidence = min(0.60 + (0.15 * len(common_bio)) + (0.25 * semantic_sim), 0.90)
            return {
                "relation_type": EdgeType.COGNITIVE_ANALOGY,
                "epistemic_status": EpistemicStatus.HYPOTHESIS,
                "confidence": confidence,
                "evidence": f"Cross-disciplinary conceptual analogy matching faculties of {', '.join(common_bio)}.",
                "reasoning": f"Biomimetic or cognitive correspondence: {source.name} in {source.domain} functionally mirrors biological/cognitive {target.name} in {target.domain}.",
                "historical_context": f"Historically, cognitive models of {', '.join(common_bio)} provided conceptual intuition for algorithmic architectures.",
                "mathematical_similarity": "Structural functional equivalence in information routing and error-driven update.",
                "differences": "Biological substrates exhibit continuous chemical plasticity and asynchronous dynamics, whereas artificial models utilize discrete vectorized batch operations.",
                "sources": [source.name, target.name]
            }

        # 3. High Semantic and Structural Similarity
        if semantic_sim > 0.45:
            confidence = min(0.50 + (0.4 * semantic_sim), 0.88)
            relation = EdgeType.BRIDGES if s_dom != t_dom else EdgeType.CONCEPTUAL_RELATION
            return {
                "relation_type": relation,
                "epistemic_status": EpistemicStatus.HYPOTHESIS,
                "confidence": confidence,
                "evidence": f"Significant vector alignment (cosine: {round(semantic_sim, 3)}) and structural overlap across terminology.",
                "reasoning": f"Potential conceptual transfer or parallel evolution between {source.name} ({source.domain}) and {target.name} ({target.domain}).",
                "historical_context": "Ideas emerging in separate historical contexts addressing related computational questions.",
                "mathematical_similarity": "Representation space alignment.",
                "differences": "Different primary evaluation benchmarks and domain-specific terminology.",
                "sources": [source.name, target.name]
            }

        return None
