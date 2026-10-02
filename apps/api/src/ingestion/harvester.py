import asyncio
import json
import uuid
from datetime import datetime
from typing import List, Dict, Any, Optional, Set, AsyncGenerator

from .base import RawPaper
from .arxiv_provider import ArxivProvider
from .openalex_provider import OpenAlexProvider
from .semantic_scholar_provider import SemanticScholarProvider
from .crossref_provider import CrossrefProvider
from .deduplicator import PaperDeduplicator

from ..graph.base import BaseGraphEngine
from ..ontology.nodes import Node, NodeType
from ..ontology.edges import Edge, EdgeType
from ..ontology.epistemic import EpistemicStatus, ProvenanceEvidence

class EndlessPaperHarvester:
    """
    Endless Scientific Paper Harvester & Recursive Citation Crawler.
    Continuously expands the knowledge graph by querying open APIs (arXiv, OpenAlex, Semantic Scholar),
    extracting concepts, algorithms, and author networks, and recursively crawling citation graphs.
    """

    DEFAULT_TAXONOMY_TOPICS = [
        {"topic": "transformers self-attention", "domain": "Deep Learning"},
        {"topic": "diffusion models nonequilibrium thermodynamics", "domain": "Deep Learning"},
        {"topic": "predictive coding active inference", "domain": "Neuroscience"},
        {"topic": "deep reinforcement learning q-learning", "domain": "Reinforcement Learning"},
        {"topic": "neurosymbolic AI reasoning logic", "domain": "Neurosymbolic AI"},
        {"topic": "information theory entropy channel capacity", "domain": "Information Theory"},
        {"topic": "cybernetics feedback control systems", "domain": "Cybernetics"},
        {"topic": "autonomous agents LLM planning tool use", "domain": "AI Agents"},
        {"topic": "variational inference bayesian networks", "domain": "Mathematics"},
        {"topic": "state space models mamba sequence modeling", "domain": "Deep Learning"},
        {"topic": "mechanistic interpretability neural networks", "domain": "AI Safety & Interpretability"},
        {"topic": "optimal transport wasserstein distance machine learning", "domain": "Mathematics"}
    ]

    def __init__(self, graph_engine: BaseGraphEngine):
        self.graph = graph_engine
        self.arxiv = ArxivProvider()
        self.openalex = OpenAlexProvider()
        self.s2 = SemanticScholarProvider()
        self.crossref = CrossrefProvider()

        # Harvester State & Metrics
        self.is_continuous_running: bool = False
        self.continuous_task: Optional[asyncio.Task] = None
        self.total_harvested_count: int = 0
        self.total_crawled_citations: int = 0
        self.last_harvest_time: Optional[datetime] = None
        self.recent_activity_log: List[Dict[str, Any]] = []

    def get_status(self) -> Dict[str, Any]:
        return {
            "is_continuous_running": self.is_continuous_running,
            "total_harvested_count": self.total_harvested_count,
            "total_crawled_citations": self.total_crawled_citations,
            "last_harvest_time": self.last_harvest_time.isoformat() if self.last_harvest_time else None,
            "recent_activity_log": self.recent_activity_log[-10:]
        }

    async def harvest_topic(
        self,
        topic: str,
        domain: str = "Deep Learning",
        max_papers: int = 10,
        source: str = "all",
        crawl_citations: bool = True,
        depth: int = 1
    ) -> Dict[str, Any]:
        """Harvest papers matching topic and expand graph."""
        harvested_papers: List[RawPaper] = []

        # 1. Fetch from OpenAlex (250M+ scientific papers)
        if source in ["all", "openalex"]:
            oa_results = await self.openalex.search(topic, limit=max_papers)
            harvested_papers.extend(oa_results)

        # 2. Fetch from arXiv preprints
        if source in ["all", "arxiv"] and len(harvested_papers) < max_papers:
            arxiv_results = await self.arxiv.search(topic, limit=max_papers)
            harvested_papers.extend(arxiv_results)

        existing_nodes = await self.graph.list_nodes(limit=2000)
        ingested_nodes = []
        new_edges = []

        for raw_paper in harvested_papers[:max_papers]:
            # Deduplicate
            dup = PaperDeduplicator.is_duplicate(
                raw_paper.title,
                existing_nodes,
                doi=raw_paper.doi,
                arxiv_id=raw_paper.arxiv_id
            )
            if dup:
                continue

            node_id = f"paper:{uuid.uuid4().hex[:8]}"
            paper_node = Node(
                id=node_id,
                type=NodeType.PAPER,
                name=raw_paper.title,
                description=raw_paper.abstract[:1500] if raw_paper.abstract else raw_paper.title,
                temporal_anchor=raw_paper.year or datetime.utcnow().year,
                domain=domain,
                subfields=raw_paper.metadata.get("concepts", [topic])[:4],
                epistemic_status=EpistemicStatus.VERIFIED,
                confidence=1.0,
                metadata={
                    "authors": raw_paper.authors,
                    "doi": raw_paper.doi,
                    "arxiv_id": raw_paper.arxiv_id,
                    "url": raw_paper.url,
                    "venue": raw_paper.venue_or_journal,
                    "citation_count": raw_paper.citation_count,
                    "openalex_id": raw_paper.metadata.get("openalex_id"),
                    "harvested_at": datetime.utcnow().isoformat()
                },
                provenance=ProvenanceEvidence(
                    source_title=raw_paper.title,
                    source_id=node_id,
                    doi_or_arxiv=raw_paper.arxiv_id or raw_paper.doi,
                    reasoning=f"Autonomous harvest matching topic '{topic}'."
                )
            )
            await self.graph.add_node(paper_node)
            existing_nodes.append(paper_node)
            ingested_nodes.append(paper_node)
            self.total_harvested_count += 1

            # Create Authors and AUTHORED_BY edges
            for author_name in raw_paper.authors[:3]:
                auth_id = f"author:{author_name.lower().replace(' ', '_')}"
                auth_node = await self.graph.get_node(auth_id)
                if not auth_node:
                    auth_node = Node(
                        id=auth_id,
                        type=NodeType.AUTHOR,
                        name=author_name,
                        description=f"Researcher in {domain}",
                        domain=domain
                    )
                    await self.graph.add_node(auth_node)
                
                auth_edge = Edge(
                    id=f"e_{node_id[:8]}_auth_{auth_id[:8]}",
                    source=node_id,
                    target=auth_id,
                    relation=EdgeType.AUTHORED_BY,
                    confidence=1.0
                )
                await self.graph.add_edge(auth_edge)
                new_edges.append(auth_edge)

            # Create Concept nodes extracted from OpenAlex / Abstract
            extracted_concepts = raw_paper.metadata.get("concepts", [])
            for c_name in extracted_concepts[:3]:
                c_id = f"concept:{c_name.lower().replace(' ', '_')}"
                c_node = await self.graph.get_node(c_id)
                if not c_node:
                    c_node = Node(
                        id=c_id,
                        type=NodeType.CONCEPT,
                        name=c_name,
                        description=f"Scientific concept identified in {domain} literature.",
                        domain=domain
                    )
                    await self.graph.add_node(c_node)

                c_edge = Edge(
                    id=f"e_{node_id[:8]}_uses_{c_id[:8]}",
                    source=node_id,
                    target=c_id,
                    relation=EdgeType.USES,
                    confidence=0.9
                )
                await self.graph.add_edge(c_edge)
                new_edges.append(c_edge)

            # Recursive Citation Crawling
            if crawl_citations and depth > 0 and raw_paper.metadata.get("openalex_id"):
                await self._crawl_references_for_node(
                    node_id,
                    raw_paper.metadata["openalex_id"],
                    domain,
                    existing_nodes,
                    max_refs=4
                )

        await self.graph.compute_metrics()
        self.last_harvest_time = datetime.utcnow()
        self.recent_activity_log.append({
            "action": "harvest_topic",
            "topic": topic,
            "domain": domain,
            "papers_added": len(ingested_nodes),
            "timestamp": datetime.utcnow().isoformat()
        })

        return {
            "topic": topic,
            "domain": domain,
            "new_papers_count": len(ingested_nodes),
            "new_edges_count": len(new_edges),
            "ingested_papers": [p.model_dump(mode="json") for p in ingested_nodes]
        }

    async def _crawl_references_for_node(
        self,
        source_node_id: str,
        openalex_id: str,
        domain: str,
        existing_nodes: List[Node],
        max_refs: int = 4
    ):
        """Fetch references for a paper and create CITES edges."""
        try:
            refs = await self.openalex.fetch_referenced_works(openalex_id, limit=max_refs)
            for ref_paper in refs:
                dup = PaperDeduplicator.is_duplicate(
                    ref_paper.title,
                    existing_nodes,
                    doi=ref_paper.doi
                )
                if dup:
                    ref_node_id = dup.id
                else:
                    ref_node_id = f"paper:{uuid.uuid4().hex[:8]}"
                    ref_node = Node(
                        id=ref_node_id,
                        type=NodeType.PAPER,
                        name=ref_paper.title,
                        description=ref_paper.abstract[:1000] if ref_paper.abstract else ref_paper.title,
                        temporal_anchor=ref_paper.year or 2020,
                        domain=domain,
                        metadata={
                            "authors": ref_paper.authors,
                            "doi": ref_paper.doi,
                            "citation_count": ref_paper.citation_count,
                            "openalex_id": ref_paper.metadata.get("openalex_id")
                        }
                    )
                    await self.graph.add_node(ref_node)
                    existing_nodes.append(ref_node)
                    self.total_harvested_count += 1

                # Create CITES edge
                cite_edge = Edge(
                    id=f"e_{source_node_id[:8]}_cites_{ref_node_id[:8]}",
                    source=source_node_id,
                    target=ref_node_id,
                    relation=EdgeType.CITES,
                    epistemic_status=EpistemicStatus.VERIFIED,
                    confidence=1.0,
                    reasoning="Direct bibliographic citation cataloged in OpenAlex."
                )
                await self.graph.add_edge(cite_edge)
                self.total_crawled_citations += 1
        except Exception as e:
            print(f"[Harvester] Citation crawl error: {e}")

    async def crawl_paper_citations(self, paper_id: str, max_depth: int = 1) -> Dict[str, Any]:
        """Crawl citations forward and backward around an existing paper node."""
        node = await self.graph.get_node(paper_id)
        if not node:
            return {"error": "Paper not found"}

        openalex_id = node.metadata.get("openalex_id")
        if not openalex_id and node.metadata.get("doi"):
            # Resolve via DOI
            resolved = await self.openalex.fetch_by_id(node.metadata["doi"])
            if resolved:
                openalex_id = resolved.metadata.get("openalex_id")

        if not openalex_id:
            # Search title on OpenAlex
            found = await self.openalex.search(node.name, limit=1)
            if found:
                openalex_id = found[0].metadata.get("openalex_id")

        if not openalex_id:
            return {"error": "Could not map paper to OpenAlex citation graph."}

        existing_nodes = await self.graph.list_nodes(limit=2000)
        crawled_count = 0

        # 1. Fetch referenced works (backward citations)
        refs = await self.openalex.fetch_referenced_works(openalex_id, limit=6)
        for p in refs:
            dup = PaperDeduplicator.is_duplicate(p.title, existing_nodes, doi=p.doi)
            ref_id = dup.id if dup else f"paper:{uuid.uuid4().hex[:8]}"
            if not dup:
                new_n = Node(
                    id=ref_id,
                    type=NodeType.PAPER,
                    name=p.title,
                    description=p.abstract[:1000] if p.abstract else p.title,
                    temporal_anchor=p.year or 2020,
                    domain=node.domain,
                    metadata={"authors": p.authors, "doi": p.doi, "citation_count": p.citation_count}
                )
                await self.graph.add_node(new_n)
                existing_nodes.append(new_n)
                crawled_count += 1

            edge = Edge(
                id=f"e_{node.id[:8]}_cites_{ref_id[:8]}",
                source=node.id,
                target=ref_id,
                relation=EdgeType.CITES,
                confidence=1.0,
                reasoning="Bibliographic reference verified in OpenAlex."
            )
            await self.graph.add_edge(edge)
            self.total_crawled_citations += 1

        # 2. Fetch citing works (forward citations)
        citing = await self.openalex.fetch_citing_works(openalex_id, limit=6)
        for p in citing:
            dup = PaperDeduplicator.is_duplicate(p.title, existing_nodes, doi=p.doi)
            cite_id = dup.id if dup else f"paper:{uuid.uuid4().hex[:8]}"
            if not dup:
                new_n = Node(
                    id=cite_id,
                    type=NodeType.PAPER,
                    name=p.title,
                    description=p.abstract[:1000] if p.abstract else p.title,
                    temporal_anchor=p.year or 2024,
                    domain=node.domain,
                    metadata={"authors": p.authors, "doi": p.doi, "citation_count": p.citation_count}
                )
                await self.graph.add_node(new_n)
                existing_nodes.append(new_n)
                crawled_count += 1

            edge = Edge(
                id=f"e_{cite_id[:8]}_cites_{node.id[:8]}",
                source=cite_id,
                target=node.id,
                relation=EdgeType.CITES,
                confidence=1.0,
                reasoning="Forward citation verified in OpenAlex."
            )
            await self.graph.add_edge(edge)
            self.total_crawled_citations += 1

        await self.graph.compute_metrics()
        return {
            "paper_id": paper_id,
            "paper_name": node.name,
            "new_nodes_added": crawled_count,
            "total_citations_linked": len(refs) + len(citing)
        }

    # Autonomous Continuous Ingestion Worker
    async def start_continuous_harvester(self, interval_seconds: int = 45):
        if self.is_continuous_running:
            return
        self.is_continuous_running = True
        self.continuous_task = asyncio.create_task(self._continuous_loop(interval_seconds))
        print(f"[Harvester] Autonomous continuous harvester started (Interval: {interval_seconds}s)")

    async def stop_continuous_harvester(self):
        self.is_continuous_running = False
        if self.continuous_task:
            self.continuous_task.cancel()
            self.continuous_task = None
        print("[Harvester] Autonomous continuous harvester stopped.")

    async def _continuous_loop(self, interval_seconds: int):
        topic_idx = 0
        while self.is_continuous_running:
            item = self.DEFAULT_TAXONOMY_TOPICS[topic_idx % len(self.DEFAULT_TAXONOMY_TOPICS)]
            topic = item["topic"]
            domain = item["domain"]
            topic_idx += 1

            try:
                print(f"[Harvester] Autonomous cycle: Harvesting '{topic}' in {domain}...")
                await self.harvest_topic(
                    topic=topic,
                    domain=domain,
                    max_papers=3,
                    source="all",
                    crawl_citations=True,
                    depth=1
                )
            except Exception as e:
                print(f"[Harvester] Background loop error: {e}")

            await asyncio.sleep(interval_seconds)

    # Real-Time SSE Stream for Topic Harvest
    async def stream_harvest(self, topic: str, domain: str = "Deep Learning", max_papers: int = 8) -> AsyncGenerator[str, None]:
        def make_event(stage: str, message: str, payload: Optional[Dict[str, Any]] = None) -> str:
            evt = {
                "timestamp": datetime.utcnow().isoformat(),
                "stage": stage,
                "message": message,
                "payload": payload or {}
            }
            return f"data: {json.dumps(evt)}\n\n"

        yield make_event("CONNECT", f"Querying OpenAlex & arXiv for '{topic}' in {domain}...")
        await asyncio.sleep(0.1)

        oa_papers = await self.openalex.search(topic, limit=max_papers)
        yield make_event("RETRIEVE", f"Found {len(oa_papers)} seminal works in OpenAlex scientific catalog.")
        await asyncio.sleep(0.1)

        arxiv_papers = await self.arxiv.search(topic, limit=max(max_papers - len(oa_papers), 2))
        yield make_event("RETRIEVE", f"Found {len(arxiv_papers)} recent preprints on arXiv.")
        await asyncio.sleep(0.1)

        all_raw = (oa_papers + arxiv_papers)[:max_papers]
        existing_nodes = await self.graph.list_nodes(limit=2000)

        ingested = []
        for p in all_raw:
            dup = PaperDeduplicator.is_duplicate(p.title, existing_nodes, doi=p.doi, arxiv_id=p.arxiv_id)
            if dup:
                yield make_event("DEDUPLICATE", f"Skipping duplicate: '{p.title}' (already in graph).")
                continue

            node_id = f"paper:{uuid.uuid4().hex[:8]}"
            node = Node(
                id=node_id,
                type=NodeType.PAPER,
                name=p.title,
                description=p.abstract[:1200] if p.abstract else p.title,
                temporal_anchor=p.year or 2024,
                domain=domain,
                subfields=p.metadata.get("concepts", [topic])[:4],
                metadata={
                    "authors": p.authors,
                    "doi": p.doi,
                    "arxiv_id": p.arxiv_id,
                    "venue": p.venue_or_journal,
                    "openalex_id": p.metadata.get("openalex_id")
                }
            )
            await self.graph.add_node(node)
            existing_nodes.append(node)
            ingested.append(node)

            yield make_event("INGEST", f"Ingested: '{p.title}' ({p.year or 'N/A'})", {
                "paper": node.model_dump(mode="json")
            })
            await asyncio.sleep(0.15)

            # Auto-extract concepts & link
            for c_name in p.metadata.get("concepts", [])[:2]:
                c_id = f"concept:{c_name.lower().replace(' ', '_')}"
                if not await self.graph.get_node(c_id):
                    await self.graph.add_node(Node(id=c_id, type=NodeType.CONCEPT, name=c_name, domain=domain, description=f"Concept in {domain}"))
                await self.graph.add_edge(Edge(id=f"e_{node_id[:8]}_{c_id[:8]}", source=node_id, target=c_id, relation=EdgeType.USES, confidence=0.85))

        await self.graph.compute_metrics()
        yield make_event("COMPLETE", f"Harvest complete. Ingested {len(ingested)} new papers and expanded knowledge graph.", {
            "total_ingested": len(ingested)
        })
