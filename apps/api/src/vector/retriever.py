import re
from typing import List, Dict, Any, Optional, Set
from ..ontology.nodes import Node, NodeType
from ..graph.base import BaseGraphEngine
from .embeddings import LocalEmbeddingService

_STOPWORDS = {
    "a", "an", "and", "are", "as", "at", "be", "by", "did", "do", "does", "for", "from", "how",
    "in", "into", "is", "it", "of", "on", "or", "the", "to", "was", "what", "when", "which",
    "who", "why", "with", "between", "about",
}


def _content_words(text: str) -> Set[str]:
    return {w for w in re.findall(r"\w+", text) if w not in _STOPWORDS and len(w) > 1}


class HybridRetriever:
    def __init__(self, graph_engine: BaseGraphEngine):
        self.graph_engine = graph_engine
        self.embedding_service = LocalEmbeddingService()

    async def search(
        self,
        query: str,
        domain_filter: Optional[str] = None,
        node_types: Optional[List[NodeType]] = None,
        limit: int = 15
    ) -> List[Dict[str, Any]]:
        query_lower = query.lower().strip()
        if not query_lower:
            return []
        query_words = _content_words(query_lower) or set(re.findall(r"\w+", query_lower))
        query_vec = self.embedding_service.get_embedding(query)

        all_nodes = await self.graph_engine.list_nodes(limit=100000)
        scored_nodes = []

        for node in all_nodes:
            if node_types and node.type not in node_types:
                continue
            if domain_filter and domain_filter.lower() not in node.domain.lower():
                continue

            node_text = f"{node.name} {node.description} {node.domain} {' '.join(node.subfields)}"
            node_vec = self.embedding_service.get_embedding(node_text)

            # 1. Semantic Vector Score
            semantic_score = self.embedding_service.cosine_similarity(query_vec, node_vec)

            # 2. Lexical Score
            node_words = set(re.findall(r"\w+", node_text.lower()))
            overlap = query_words.intersection(node_words)
            lexical_score = len(overlap) / max(len(query_words), 1)

            # Exact title or term bonus
            exact_bonus = 0.4 if query_lower in node.name.lower() else 0.0

            # 3. Graph Topological Boost (PageRank / Centrality)
            graph_boost = (node.pagerank or 0.01) * 2.0

            # Composite hybrid score
            composite_score = (0.45 * semantic_score) + (0.35 * lexical_score) + exact_bonus + graph_boost

            if composite_score > 0.15:
                scored_nodes.append({
                    "node": node.model_dump(mode="json"),
                    "score": round(composite_score, 4),
                    "semantic_score": round(semantic_score, 4),
                    "lexical_score": round(lexical_score, 4),
                    "match_reason": self._explain_match(node, query_lower, semantic_score, lexical_score)
                })

        scored_nodes.sort(key=lambda x: x["score"], reverse=True)
        return scored_nodes[:limit]

    def _explain_match(self, node: Node, query: str, sem_score: float, lex_score: float) -> str:
        if query in node.name.lower():
            return f"Exact name match on '{node.name}'"
        elif lex_score > 0.5:
            return f"High terminology overlap in {node.domain}"
        elif sem_score > 0.4:
            return f"Strong conceptual and vector similarity in {node.domain}"
        return "Broad contextual affinity"
