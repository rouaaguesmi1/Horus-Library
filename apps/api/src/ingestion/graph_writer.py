"""
Single path for turning provider records (RawPaper) into graph nodes and edges.

Every ingestion entry point (topic harvest, streamed harvest, citation crawl, direct
ingest, the research agent's live acquisition) goes through here, so deduplication,
author/concept linking, and edge IDs behave the same everywhere.
"""
import uuid
from datetime import datetime
from typing import List, Optional, Tuple

from .base import RawPaper
from .deduplicator import PaperDeduplicator
from ..graph.base import BaseGraphEngine
from ..ontology.nodes import Node, NodeType
from ..ontology.edges import Edge, EdgeType
from ..ontology.epistemic import EpistemicStatus, ProvenanceEvidence
from ..ontology.ids import make_edge_id

# Node types whose names, when found verbatim in an abstract, justify a MENTIONS link
_LINKABLE_TYPES = {
    NodeType.CONCEPT, NodeType.ALGORITHM, NodeType.ARCHITECTURE, NodeType.MODEL,
    NodeType.MATHEMATICAL_CONCEPT, NodeType.METHOD, NodeType.COGNITIVE_CONCEPT,
    NodeType.BIOLOGICAL_CONCEPT, NodeType.THEOREM, NodeType.FIELD, NodeType.SUBFIELD,
}


# Same ID scheme as existing stored data, so re-harvesting reuses author/concept nodes
def author_node_id(name: str) -> str:
    return f"author:{name.strip().lower().replace(' ', '_')}"


def concept_node_id(name: str) -> str:
    return f"concept:{name.strip().lower().replace(' ', '_')}"


def build_paper_node(raw: RawPaper, domain: str, reasoning: str, subfields: Optional[List[str]] = None) -> Node:
    node_id = f"paper:{uuid.uuid4().hex[:12]}"
    concepts = raw.metadata.get("concepts") or []
    return Node(
        id=node_id,
        type=NodeType.PAPER,
        name=raw.title,
        description=(raw.abstract or raw.title)[:1500],
        # Unknown year stays unknown instead of being invented
        temporal_anchor=raw.year,
        domain=domain,
        subfields=(subfields or concepts)[:4],
        epistemic_status=EpistemicStatus.VERIFIED,
        confidence=1.0,
        metadata={
            "authors": raw.authors,
            "doi": raw.doi,
            "arxiv_id": raw.arxiv_id,
            "url": raw.url,
            "venue": raw.venue_or_journal,
            "citation_count": raw.citation_count,
            "openalex_id": raw.metadata.get("openalex_id"),
            "pmid": raw.metadata.get("pmid"),
            "pmcid": raw.metadata.get("pmcid"),
            "source_provider": raw.metadata.get("provider"),
            "concepts": concepts,
            "harvested_at": datetime.utcnow().isoformat(),
        },
        provenance=ProvenanceEvidence(
            source_title=raw.title,
            source_id=node_id,
            source_url=raw.url,
            doi_or_arxiv=raw.arxiv_id or raw.doi,
            reasoning=reasoning,
            discovered_by="ingestion_pipeline",
        ),
    )


async def link_edge(
    graph: BaseGraphEngine,
    source: str,
    target: str,
    relation: EdgeType,
    reasoning: str,
    confidence: float = 1.0,
    status: EpistemicStatus = EpistemicStatus.VERIFIED,
) -> Edge:
    edge = Edge(
        id=make_edge_id(source, relation.value, target),
        source=source,
        target=target,
        relation=relation,
        epistemic_status=status,
        confidence=confidence,
        reasoning=reasoning,
    )
    return await graph.add_edge(edge)


async def ingest_raw_paper(
    graph: BaseGraphEngine,
    raw: RawPaper,
    domain: str,
    existing_nodes: List[Node],
    reasoning: str,
    max_authors: int = 3,
    max_concepts: int = 3,
) -> Tuple[Node, bool, List[Edge]]:
    """
    Add a paper (or find its duplicate) and link it to authors, provider concepts, and
    existing graph entities named in its abstract.

    Returns (node, created, new_edges). ``existing_nodes`` is updated in place so a
    caller ingesting many papers deduplicates against its own earlier inserts too.
    """
    duplicate = PaperDeduplicator.is_duplicate(raw.title, existing_nodes, doi=raw.doi, arxiv_id=raw.arxiv_id)
    if duplicate:
        return duplicate, False, []

    paper = build_paper_node(raw, domain, reasoning)
    await graph.add_node(paper)
    existing_nodes.append(paper)
    edges: List[Edge] = []

    for author_name in raw.authors[:max_authors]:
        if not author_name or author_name == "Unknown":
            continue
        auth_id = author_node_id(author_name)
        if not await graph.get_node(auth_id):
            author = Node(
                id=auth_id, type=NodeType.AUTHOR, name=author_name,
                description=f"Researcher whose work appears in {domain}.", domain=domain,
            )
            await graph.add_node(author)
            existing_nodes.append(author)
        edges.append(await link_edge(
            graph, paper.id, auth_id, EdgeType.AUTHORED_BY,
            "Authorship recorded in the bibliographic metadata.",
        ))

    concept_source = raw.metadata.get("concept_source") or "OpenAlex"
    for concept_name in (raw.metadata.get("concepts") or [])[:max_concepts]:
        c_id = concept_node_id(concept_name)
        if not await graph.get_node(c_id):
            concept = Node(
                id=c_id, type=NodeType.CONCEPT, name=concept_name,
                description=f"Research topic indexed by {concept_source} in {domain} literature.", domain=domain,
            )
            await graph.add_node(concept)
            existing_nodes.append(concept)
        edges.append(await link_edge(
            graph, paper.id, c_id, EdgeType.USES,
            f"{concept_source} classifies this work under '{concept_name}'.",
            confidence=0.85, status=EpistemicStatus.INFERRED,
        ))

    abstract = (raw.abstract or "").lower()
    if abstract:
        for other in existing_nodes:
            if other.id == paper.id or other.type not in _LINKABLE_TYPES:
                continue
            # Short names ("RL", "AI") match too much text to count as evidence
            name = other.name.lower()
            if len(name) >= 6 and name in abstract:
                edges.append(await link_edge(
                    graph, paper.id, other.id, EdgeType.MENTIONS,
                    f"The abstract explicitly names '{other.name}'.",
                    confidence=0.8, status=EpistemicStatus.INFERRED,
                ))

    return paper, True, edges


async def ingest_citation(
    graph: BaseGraphEngine,
    citing_id: str,
    cited_raw: RawPaper,
    domain: str,
    existing_nodes: List[Node],
    reasoning: str,
    cited_is_source: bool = False,
) -> Tuple[Node, bool]:
    """
    Ensure ``cited_raw`` exists as a node and add a CITES edge.

    With ``cited_is_source`` the direction flips: the fetched paper cites ``citing_id``
    (forward citation), otherwise ``citing_id`` cites the fetched paper (reference).
    """
    node, created, _ = await ingest_raw_paper(
        graph, cited_raw, domain, existing_nodes,
        reasoning="Discovered while crawling the OpenAlex citation graph.",
        max_authors=2, max_concepts=1,
    )
    source, target = (node.id, citing_id) if cited_is_source else (citing_id, node.id)
    if source != target:
        await link_edge(graph, source, target, EdgeType.CITES, reasoning)
    return node, created
