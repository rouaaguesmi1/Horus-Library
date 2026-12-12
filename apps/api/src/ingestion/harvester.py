import asyncio
import json
from datetime import datetime
from typing import List, Dict, Any, Optional, AsyncGenerator, Tuple

from pathlib import Path

from .base import RawPaper, SearchFilters
from .deduplicator import PaperDeduplicator
from .arxiv_provider import ArxivProvider
from .pubmed_provider import PubMedProvider
from .openalex_provider import OpenAlexProvider
from .semantic_scholar_provider import SemanticScholarProvider
from .crossref_provider import CrossrefProvider
from .graph_writer import ingest_raw_paper, ingest_citation

from ..core.config import settings
from ..graph.base import BaseGraphEngine
from ..ontology.nodes import Node


class EndlessPaperHarvester:
    """
    Endless Scientific Paper Harvester & Recursive Citation Crawler.
    Continuously expands the knowledge graph by querying open APIs (OpenAlex, arXiv,
    Semantic Scholar), linking authors and concepts, and crawling citation graphs.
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

    MAX_LOG_ENTRIES = 100

    def __init__(self, graph_engine: BaseGraphEngine):
        self.graph = graph_engine
        self.arxiv = ArxivProvider()
        self.openalex = OpenAlexProvider()
        self.s2 = SemanticScholarProvider()
        self.crossref = CrossrefProvider()
        self.pubmed = PubMedProvider()
        self.topics_path = Path(settings.BASE_DIR) / "data" / "harvest_topics.json"
        self.topics: List[Dict[str, str]] = self._load_topics()

        # Harvester state & metrics
        self.is_continuous_running: bool = False
        self.continuous_task: Optional[asyncio.Task] = None
        self.continuous_interval: Optional[int] = None
        self.total_harvested_count: int = 0
        self.total_crawled_citations: int = 0
        self.last_harvest_time: Optional[datetime] = None
        self.last_error: Optional[str] = None
        self.recent_activity_log: List[Dict[str, Any]] = []

    def get_status(self) -> Dict[str, Any]:
        return {
            "is_continuous_running": self.is_continuous_running,
            "continuous_interval_seconds": self.continuous_interval,
            "total_harvested_count": self.total_harvested_count,
            "total_crawled_citations": self.total_crawled_citations,
            "last_harvest_time": self.last_harvest_time.isoformat() if self.last_harvest_time else None,
            "last_error": self.last_error,
            "recent_activity_log": self.recent_activity_log[-10:]
        }

    # ─── Background topic list (editable, saved to disk) ─────────────────────

    def _load_topics(self) -> List[Dict[str, str]]:
        try:
            if self.topics_path.exists():
                data = json.loads(self.topics_path.read_text(encoding="utf-8"))
                topics = [{"topic": str(t["topic"]).strip(), "domain": str(t.get("domain") or "General").strip()}
                          for t in data if str(t.get("topic", "")).strip()]
                if topics:
                    return topics
        except Exception as e:
            print(f"[Harvester] Could not read {self.topics_path}: {e}; using the built-in topics.")
        return [dict(t) for t in self.DEFAULT_TAXONOMY_TOPICS]

    def set_topics(self, topics: List[Dict[str, str]]) -> List[Dict[str, str]]:
        cleaned = []
        seen = set()
        for t in topics:
            topic = str(t.get("topic", "")).strip()
            domain = str(t.get("domain") or "General").strip() or "General"
            key = (topic.lower(), domain.lower())
            if topic and key not in seen:
                seen.add(key)
                cleaned.append({"topic": topic[:200], "domain": domain[:80]})
        if not cleaned:
            raise ValueError("The background harvest needs at least one topic.")
        self.topics_path.parent.mkdir(parents=True, exist_ok=True)
        tmp = self.topics_path.with_suffix(".json.tmp")
        tmp.write_text(json.dumps(cleaned, indent=2, ensure_ascii=False), encoding="utf-8")
        tmp.replace(self.topics_path)
        self.topics = cleaned
        return cleaned

    def reset_topics(self) -> List[Dict[str, str]]:
        return self.set_topics([dict(t) for t in self.DEFAULT_TAXONOMY_TOPICS])

    def _log(self, entry: Dict[str, Any]):
        entry["timestamp"] = datetime.utcnow().isoformat()
        self.recent_activity_log.append(entry)
        del self.recent_activity_log[:-self.MAX_LOG_ENTRIES]

    SOURCE_ORDER = {
        "all": ["openalex", "arxiv", "semantic_scholar", "pubmed"],
        "openalex": ["openalex"],
        "arxiv": ["arxiv"],
        "semantic_scholar": ["semantic_scholar"],
        "pubmed": ["pubmed"],
    }
    SOURCE_LABELS = {"all": "OpenAlex, arXiv, Semantic Scholar & PubMed", "openalex": "OpenAlex",
                     "arxiv": "arXiv", "semantic_scholar": "Semantic Scholar", "pubmed": "PubMed"}

    def _provider(self, key: str):
        return {"openalex": self.openalex, "arxiv": self.arxiv,
                "semantic_scholar": self.s2, "pubmed": self.pubmed}[key]

    async def _fetch_topic(
        self, topic: str, max_papers: int, source: str, filters: Optional[SearchFilters] = None
    ) -> Tuple[List[RawPaper], List[str]]:
        """
        Gather up to ``max_papers`` works for a topic. Every result passes ``filters.accepts``
        whatever the source could filter itself. Returns (papers, notes about skipped sources).
        """
        filters = filters if filters and filters.is_active() else None
        papers: List[RawPaper] = []
        notes: List[str] = []
        seen_titles = set()
        rejected = 0
        for key in self.SOURCE_ORDER.get(source, self.SOURCE_ORDER["all"]):
            if len(papers) >= max_papers:
                break
            provider = self._provider(key)
            reason = provider.cannot_honor(filters)
            if reason:
                notes.append(f"Skipped {provider.name}: {reason}.")
                continue
            wanted = max_papers - len(papers)
            # Ask for more than needed when the final check may still drop some
            ask = min(100, wanted * 2 if filters else wanted)
            try:
                found = await provider.search(topic, limit=ask, filters=filters)
            except Exception as e:
                notes.append(f"{provider.name} failed: {e}")
                continue
            for p in found:
                if filters and not filters.accepts(p):
                    rejected += 1
                    continue
                title_key = PaperDeduplicator.normalize_title(p.title)
                if title_key in seen_titles:
                    continue
                seen_titles.add(title_key)
                papers.append(p)
                if len(papers) >= max_papers:
                    break
        if rejected:
            notes.append(f"{rejected} result{'s' if rejected != 1 else ''} did not meet the filters and were left out.")
        return papers, notes

    async def harvest_topic(
        self,
        topic: str,
        domain: str = "Deep Learning",
        max_papers: int = 10,
        source: str = "all",
        crawl_citations: bool = True,
        depth: int = 1,
        filters: Optional[SearchFilters] = None,
    ) -> Dict[str, Any]:
        """Harvest papers matching a topic and expand the graph around them."""
        raw_papers, notes = await self._fetch_topic(topic, max_papers, source, filters)
        existing_nodes = await self.graph.list_nodes(limit=100000)
        ingested: List[Node] = []
        new_edges = 0

        async with self.graph.batch():
            for raw in raw_papers:
                node, created, edges = await ingest_raw_paper(
                    self.graph, raw, domain, existing_nodes,
                    reasoning=f"Harvested from open scholarly APIs for the topic '{topic}'.",
                )
                if not created:
                    continue
                ingested.append(node)
                new_edges += len(edges)
                self.total_harvested_count += 1

                openalex_id = raw.metadata.get("openalex_id")
                if crawl_citations and depth > 0 and openalex_id:
                    new_edges += await self._crawl_references(node.id, openalex_id, domain, existing_nodes, depth)

        await self.graph.compute_metrics()
        self.last_harvest_time = datetime.utcnow()
        self._log({"action": "harvest_topic", "topic": topic, "domain": domain, "papers_added": len(ingested)})

        return {
            "topic": topic,
            "domain": domain,
            "fetched_count": len(raw_papers),
            "filters": filters.model_dump() if filters and filters.is_active() else None,
            "notes": notes,
            "new_papers_count": len(ingested),
            "new_edges_count": new_edges,
            "ingested_papers": [p.model_dump(mode="json") for p in ingested]
        }

    async def _crawl_references(
        self,
        source_node_id: str,
        openalex_id: str,
        domain: str,
        existing_nodes: List[Node],
        depth: int,
        max_refs: int = 4
    ) -> int:
        """Fetch references for a paper, link them with CITES edges, and recurse to `depth`."""
        linked = 0
        try:
            refs = await self.openalex.fetch_referenced_works(openalex_id, limit=max_refs)
        except Exception as e:
            self.last_error = f"Citation crawl failed: {e}"
            return 0

        for ref in refs:
            node, created = await ingest_citation(
                self.graph, source_node_id, ref, domain, existing_nodes,
                reasoning="Bibliographic reference catalogued in OpenAlex.",
            )
            linked += 1
            self.total_crawled_citations += 1
            if created:
                self.total_harvested_count += 1
                ref_oa = ref.metadata.get("openalex_id")
                if depth > 1 and ref_oa:
                    # Narrow the fan-out at each level to keep crawls bounded
                    linked += await self._crawl_references(node.id, ref_oa, domain, existing_nodes, depth - 1, max_refs=2)
        return linked

    async def _resolve_openalex_id(self, node: Node) -> Optional[str]:
        openalex_id = node.metadata.get("openalex_id")
        if openalex_id:
            return openalex_id
        for key in ("doi", "arxiv_id"):
            ident = node.metadata.get(key)
            if not ident:
                continue
            lookup = ident if key == "doi" else f"doi:10.48550/arXiv.{ident}"
            resolved = await self.openalex.fetch_by_id(lookup)
            if resolved and resolved.metadata.get("openalex_id"):
                return resolved.metadata["openalex_id"]
        found = await self.openalex.search(node.name, limit=1)
        if found and found[0].title.strip().lower() == node.name.strip().lower():
            return found[0].metadata.get("openalex_id")
        return None

    async def crawl_paper_citations(self, paper_id: str, max_depth: int = 1) -> Dict[str, Any]:
        """Crawl references (backward) and citing works (forward) around an existing paper."""
        node = await self.graph.get_node(paper_id)
        if not node:
            return {"error": "Paper not found"}

        openalex_id = await self._resolve_openalex_id(node)
        if not openalex_id:
            return {"error": "Could not map this entity to a work in the OpenAlex citation graph."}

        if node.metadata.get("openalex_id") != openalex_id:
            node.metadata["openalex_id"] = openalex_id
            await self.graph.add_node(node)

        existing_nodes = await self.graph.list_nodes(limit=100000)
        before = len(existing_nodes)
        refs = await self.openalex.fetch_referenced_works(openalex_id, limit=6)
        citing = await self.openalex.fetch_citing_works(openalex_id, limit=6)

        async with self.graph.batch():
            for ref in refs:
                await ingest_citation(
                    self.graph, node.id, ref, node.domain, existing_nodes,
                    reasoning="Bibliographic reference catalogued in OpenAlex.",
                )
            for cit in citing:
                await ingest_citation(
                    self.graph, node.id, cit, node.domain, existing_nodes,
                    reasoning="Forward citation catalogued in OpenAlex.", cited_is_source=True,
                )

        new_nodes = len(existing_nodes) - before
        self.total_harvested_count += new_nodes
        self.total_crawled_citations += len(refs) + len(citing)
        await self.graph.compute_metrics()
        self._log({"action": "crawl_citations", "topic": node.name, "domain": node.domain, "papers_added": new_nodes})
        return {
            "paper_id": paper_id,
            "paper_name": node.name,
            "new_nodes_added": new_nodes,
            "references_linked": len(refs),
            "citing_works_linked": len(citing),
            "total_citations_linked": len(refs) + len(citing)
        }

    # ─── Autonomous continuous ingestion worker ──────────────────────────────

    async def start_continuous_harvester(self, interval_seconds: int = 45):
        if self.is_continuous_running:
            return
        self.is_continuous_running = True
        self.continuous_interval = max(10, int(interval_seconds))
        self.continuous_task = asyncio.create_task(self._continuous_loop(self.continuous_interval))
        print(f"[Harvester] Autonomous continuous harvester started (interval: {self.continuous_interval}s)")

    async def stop_continuous_harvester(self):
        self.is_continuous_running = False
        task, self.continuous_task = self.continuous_task, None
        if task:
            task.cancel()
            try:
                await task
            except (asyncio.CancelledError, Exception):
                pass
        print("[Harvester] Autonomous continuous harvester stopped.")

    async def _continuous_loop(self, interval_seconds: int):
        topic_idx = 0
        while self.is_continuous_running:
            topics = self.topics or self.DEFAULT_TAXONOMY_TOPICS
            item = topics[topic_idx % len(topics)]
            topic_idx += 1
            try:
                print(f"[Harvester] Autonomous cycle: harvesting '{item['topic']}' in {item['domain']}...")
                await self.harvest_topic(
                    topic=item["topic"], domain=item["domain"], max_papers=3,
                    source="all", crawl_citations=True, depth=1
                )
                self.last_error = None
            except asyncio.CancelledError:
                raise
            except Exception as e:
                self.last_error = f"Background cycle failed: {e}"
                print(f"[Harvester] {self.last_error}")
            await asyncio.sleep(interval_seconds)

    # ─── Real-time SSE stream for a topic harvest ────────────────────────────

    async def stream_harvest(
        self,
        topic: str,
        domain: str = "Deep Learning",
        max_papers: int = 8,
        source: str = "all",
        crawl_citations: bool = False,
        filters: Optional[SearchFilters] = None,
    ) -> AsyncGenerator[str, None]:
        def make_event(stage: str, message: str, payload: Optional[Dict[str, Any]] = None) -> str:
            evt = {
                "timestamp": datetime.utcnow().isoformat(),
                "stage": stage,
                "message": message,
                "payload": payload or {}
            }
            return f"data: {json.dumps(evt, default=str)}\n\n"

        try:
            active = filters if filters and filters.is_active() else None
            refine = f" ({active.describe()})" if active else ""
            yield make_event("CONNECT", f"Querying {self.SOURCE_LABELS.get(source, source)} for '{topic}' in {domain}{refine}...",
                             {"filters": active.model_dump() if active else None})

            all_raw, notes = await self._fetch_topic(topic, max_papers, source, active)
            yield make_event("RETRIEVE", f"Retrieved {len(all_raw)} candidate works.", {"notes": notes})
            for note in notes:
                yield make_event("RETRIEVE", note)
            if not all_raw:
                hint = ("Nothing matched these filters; try widening them." if active
                        else "No papers returned. The providers may be unreachable or rate-limiting; try again shortly.")
                yield make_event("ERROR", hint)
                return

            existing_nodes = await self.graph.list_nodes(limit=100000)
            ingested = 0
            async with self.graph.batch():
                for p in all_raw:
                    node, created, edges = await ingest_raw_paper(
                        self.graph, p, domain, existing_nodes,
                        reasoning=f"Harvested from open scholarly APIs for the topic '{topic}'.",
                    )
                    if not created:
                        yield make_event("DEDUPLICATE", f"Skipping duplicate: '{p.title}' (already in graph).")
                        continue
                    ingested += 1
                    self.total_harvested_count += 1
                    yield make_event("INGEST", f"Ingested: '{p.title}' ({p.year or 'year unknown'})", {
                        "paper": node.model_dump(mode="json"),
                        "edges_created": len(edges)
                    })
                    openalex_id = p.metadata.get("openalex_id")
                    if crawl_citations and openalex_id:
                        linked = await self._crawl_references(node.id, openalex_id, domain, existing_nodes, depth=1)
                        if linked:
                            yield make_event("CITE", f"Linked {linked} references cited by '{p.title}'.", {
                                "references_linked": linked
                            })

            await self.graph.compute_metrics()
            self.last_harvest_time = datetime.utcnow()
            self._log({"action": "stream_harvest", "topic": topic, "domain": domain, "papers_added": ingested})
            yield make_event("COMPLETE", f"Harvest complete. Ingested {ingested} new papers.", {
                "total_ingested": ingested
            })
        except Exception as e:
            self.last_error = f"Streamed harvest failed: {e}"
            yield make_event("ERROR", self.last_error)
