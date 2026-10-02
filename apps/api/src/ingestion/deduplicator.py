import re
from typing import Optional, List
from ..ontology.nodes import Node

class PaperDeduplicator:
    @staticmethod
    def normalize_title(title: str) -> str:
        cleaned = re.sub(r"[^\w\s]", "", title.lower())
        return " ".join(cleaned.split())

    @classmethod
    def is_duplicate(cls, new_paper_title: str, existing_nodes: List[Node], doi: Optional[str] = None, arxiv_id: Optional[str] = None) -> Optional[Node]:
        norm_new_title = cls.normalize_title(new_paper_title)
        new_words = set(norm_new_title.split())

        for node in existing_nodes:
            if node.type.value != "Paper":
                continue

            # Check DOI
            existing_doi = node.metadata.get("doi")
            if doi and existing_doi and doi.lower().strip() == existing_doi.lower().strip():
                return node

            # Check arXiv ID
            existing_arxiv = node.metadata.get("arxiv_id")
            if arxiv_id and existing_arxiv and arxiv_id.lower().strip() == existing_arxiv.lower().strip():
                return node

            # Check Normalized Title Token Overlap (Jaccard similarity)
            norm_existing = cls.normalize_title(node.name)
            if norm_new_title == norm_existing:
                return node

            existing_words = set(norm_existing.split())
            if len(new_words) > 3 and len(existing_words) > 3:
                intersection = new_words.intersection(existing_words)
                union = new_words.union(existing_words)
                jaccard = len(intersection) / len(union)
                if jaccard > 0.85:
                    return node

        return None
