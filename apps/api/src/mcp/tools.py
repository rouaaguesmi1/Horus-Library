import json
from typing import Dict, Any, List, Callable, Awaitable

from ..graph.base import BaseGraphEngine
from ..vector.retriever import HybridRetriever
from ..agents.discovery_engine import ConnectionDiscoveryEngine
from ..agents.pathfinder import ResearchPathfinder
from ..agents.contradiction_engine import ContradictionEngine
from ..ontology.nodes import NodeType


def _schema(properties: Dict[str, Any], required: List[str] = ()) -> Dict[str, Any]:
    return {"type": "object", "properties": properties, "required": list(required)}


_STR = {"type": "string"}
_INT = {"type": "integer"}


class ToolError(Exception):
    """A tool-level failure reported to the client as isError content, not a protocol error."""


class MCPToolRegistry:
    """Research tools exposed over the Model Context Protocol."""

    def __init__(self, graph_engine: BaseGraphEngine):
        self.graph = graph_engine
        self.retriever = HybridRetriever(graph_engine)
        self.discovery = ConnectionDiscoveryEngine(graph_engine)
        self.pathfinder = ResearchPathfinder(graph_engine)
        self.contradictions = ContradictionEngine(graph_engine)

        self._tools: Dict[str, Dict[str, Any]] = {}
        self._handlers: Dict[str, Callable[[Dict[str, Any]], Awaitable[Any]]] = {}
        self._register_all()

    def _register(self, name: str, description: str, schema: Dict[str, Any], handler):
        self._tools[name] = {"name": name, "description": description, "inputSchema": schema}
        self._handlers[name] = handler

    def get_tool_definitions(self) -> List[Dict[str, Any]]:
        return list(self._tools.values())

    async def execute_tool(self, name: str, args: Dict[str, Any]) -> Any:
        handler = self._handlers.get(name)
        if not handler:
            raise ToolError(f"Unknown tool: {name}")
        return await handler(args or {})

    # ─── Tool catalogue ───────────────────────────────────────────────────────

    def _register_all(self):
        self._register(
            "paper_search",
            "Hybrid semantic + lexical + PageRank search over papers, concepts, algorithms and people in the knowledge graph. Returns node IDs to use with the other tools.",
            _schema({"query": _STR, "domain": {**_STR, "description": "Optional domain filter"},
                     "limit": {**_INT, "default": 10}}, ["query"]),
            self._paper_search,
        )
        self._register(
            "paper_fetch",
            "Full record for one node (paper, concept, ...) plus its direct relationships with reasoning and epistemic status.",
            _schema({"node_id": _STR}, ["node_id"]),
            self._paper_fetch,
        )
        self._register(
            "paper_ingest",
            "Fetch a paper by arXiv ID, DOI, or title query from arXiv/OpenAlex/Crossref and add it to the graph with author and concept links.",
            _schema({"identifier_or_query": _STR, "domain": {**_STR, "default": "Deep Learning"}}, ["identifier_or_query"]),
            self._paper_ingest,
        )
        self._register(
            "graph_neighborhood",
            "Subgraph within `radius` hops (1-3) of a node.",
            _schema({"node_id": _STR, "radius": {**_INT, "default": 1}}, ["node_id"]),
            self._graph_neighborhood,
        )
        self._register(
            "find_intellectual_path",
            "Shortest documented lineage between two nodes, with an explanation and evidence for every hop. Reports clearly when no documented path exists.",
            _schema({"source_id": _STR, "target_id": _STR, "max_depth": {**_INT, "default": 7}}, ["source_id", "target_id"]),
            self._find_path,
        )
        self._register(
            "find_cross_domain_bridges",
            "Entities connecting two disciplines (e.g. 'Cognitive Science' and 'Deep Learning').",
            _schema({"domain_a": _STR, "domain_b": _STR, "top_k": {**_INT, "default": 10}}, ["domain_a", "domain_b"]),
            self._bridges,
        )
        self._register(
            "discover_hidden_connections",
            "Candidate mathematical, cognitive or conceptual links for a node that are NOT yet in the graph. Results are hypotheses with confidence scores, not facts.",
            _schema({"node_id": _STR, "target_domain": _STR, "min_confidence": {"type": "number", "default": 0.5}}, ["node_id"]),
            self._discover,
        )
        self._register(
            "contradiction_search",
            "Critiques, contradictions and supporting evidence recorded for a node.",
            _schema({"node_id": _STR}, ["node_id"]),
            self._contradictions,
        )
        self._register(
            "timeline_query",
            "Chronologically ordered entities between two years, optionally filtered by domain.",
            _schema({"start_year": {**_INT, "default": 1940}, "end_year": {**_INT, "default": 2026},
                     "domain": _STR, "limit": {**_INT, "default": 50}}),
            self._timeline,
        )
        self._register(
            "list_domains",
            "Research domains present in the graph with entity counts.",
            _schema({}),
            self._domains,
        )
        self._register(
            "note_create",
            "Save a Markdown research note. [[Entity Name]] wikilinks are linked to matching graph nodes. Marked as AI-generated.",
            _schema({"title": _STR, "content_markdown": _STR, "tags": {"type": "array", "items": _STR}}, ["title", "content_markdown"]),
            self._note_create,
        )
        self._register(
            "note_search",
            "Full-text search across research notes (title and body).",
            _schema({"query": _STR, "limit": {**_INT, "default": 10}}, ["query"]),
            self._note_search,
        )
        self._register(
            "run_investigation",
            "Run the autonomous research agent on a question: retrieves anchors, analyses the neighborhood, proposes and stores provisional (HYPOTHESIS/INFERRED) links, and returns a synthesis.",
            _schema({"query": _STR, "domain": _STR}, ["query"]),
            self._investigate,
        )

    # ─── Handlers ─────────────────────────────────────────────────────────────

    async def _require_node(self, node_id: str):
        node = await self.graph.get_node(node_id or "")
        if not node:
            raise ToolError(f"No node with id '{node_id}'. Use paper_search to find valid IDs.")
        return node

    async def _paper_search(self, a):
        limit = max(1, min(int(a.get("limit", 10)), 50))
        results = await self.retriever.search(query=a.get("query", ""), domain_filter=a.get("domain"), limit=limit)
        return {"results": [{
            "id": r["node"]["id"], "name": r["node"]["name"], "type": r["node"]["type"],
            "domain": r["node"]["domain"], "year": r["node"].get("temporal_anchor"),
            "score": r["score"], "match_reason": r["match_reason"],
            "description": r["node"]["description"][:300],
        } for r in results]}

    async def _paper_fetch(self, a):
        node = await self._require_node(a.get("node_id"))
        relations = []
        for e in await self.graph.list_edges(source_id=node.id, limit=None) + await self.graph.list_edges(target_id=node.id, limit=None):
            other_id = e.target if e.source == node.id else e.source
            other = await self.graph.get_node(other_id)
            relations.append({
                "edge_id": e.id, "relation": e.relation.value,
                "direction": "outgoing" if e.source == node.id else "incoming",
                "other_id": other_id, "other_name": other.name if other else other_id,
                "epistemic_status": e.epistemic_status.value, "confidence": e.confidence,
                "reasoning": e.reasoning, "human_verified": e.human_verified,
            })
        return {"node": node.model_dump(mode="json"), "relations": relations}

    async def _paper_ingest(self, a):
        from ..api.paper_routes import IngestRequest, ingest_paper
        from fastapi import HTTPException
        try:
            return await ingest_paper(IngestRequest(
                identifier_or_query=a.get("identifier_or_query", ""), domain=a.get("domain") or "Deep Learning"
            ))
        except HTTPException as e:
            raise ToolError(str(e.detail))

    async def _graph_neighborhood(self, a):
        await self._require_node(a.get("node_id"))
        radius = max(1, min(int(a.get("radius", 1)), 3))
        return await self.graph.get_neighborhood(node_id=a["node_id"], radius=radius)

    async def _find_path(self, a):
        return await self.pathfinder.find_intellectual_path(
            source_id=a.get("source_id", ""), target_id=a.get("target_id", ""),
            max_depth=max(1, min(int(a.get("max_depth", 7)), 10)),
        )

    async def _bridges(self, a):
        return {"bridges": await self.graph.find_cross_domain_bridges(
            domain_a=a.get("domain_a", ""), domain_b=a.get("domain_b", ""),
            top_k=max(1, min(int(a.get("top_k", 10)), 50)),
        )}

    async def _discover(self, a):
        await self._require_node(a.get("node_id"))
        candidates = await self.discovery.discover_connections_for_node(
            node_id=a["node_id"], target_domain=a.get("target_domain"),
            min_confidence=float(a.get("min_confidence", 0.5)),
        )
        return {"note": "Candidates are unverified hypotheses.", "candidates": [{
            "target_id": c["target_node"]["id"], "target_name": c["target_node"]["name"],
            "relation_type": c["relation_type"], "epistemic_status": c["epistemic_status"],
            "confidence": c["confidence"], "evidence": c["evidence"], "reasoning": c["reasoning"],
            "historical_context": c["historical_context"],
        } for c in candidates[:15]]}

    async def _contradictions(self, a):
        result = await self.contradictions.get_contradictions_and_debates(a.get("node_id", ""))
        if "error" in result:
            raise ToolError(result["error"])
        return result

    async def _timeline(self, a):
        start, end = int(a.get("start_year", 1940)), int(a.get("end_year", 2026))
        nodes = await self.graph.list_nodes(domain=a.get("domain"), year_min=start, year_max=end, limit=100000)
        nodes = sorted((n for n in nodes if n.type != NodeType.NOTE), key=lambda n: n.temporal_anchor or 0)
        limit = max(1, min(int(a.get("limit", 50)), 500))
        return {"total": len(nodes), "events": [{
            "id": n.id, "name": n.name, "type": n.type.value, "year": n.temporal_anchor, "domain": n.domain,
        } for n in nodes[:limit]]}

    async def _domains(self, a):
        from ..api.graph_routes import list_domains
        return await list_domains()

    async def _note_create(self, a):
        from ..api.note_routes import NoteCreate, create_note
        from ..db.database import AsyncSessionLocal
        async with AsyncSessionLocal() as db:
            return await create_note(NoteCreate(
                title=a.get("title", "Untitled"), content=a.get("content_markdown", ""),
                is_ai_generated=True, tags=a.get("tags") or [],
            ), db)

    async def _note_search(self, a):
        from ..api.note_routes import list_notes
        from ..db.database import AsyncSessionLocal
        async with AsyncSessionLocal() as db:
            notes = (await list_notes(q=a.get("query", ""), tag=None, db=db))["notes"]
        limit = max(1, min(int(a.get("limit", 10)), 50))
        return {"notes": [{"id": n["id"], "title": n["title"], "excerpt": n["content"][:400],
                           "is_ai_generated": n["is_ai_generated"], "tags": n["tags"]} for n in notes[:limit]]}

    async def _investigate(self, a):
        from ..agents.orchestrator import ResearchOrchestrator
        events = []
        async for raw in ResearchOrchestrator(self.graph).execute_investigation(a.get("query", ""), a.get("domain")):
            events.append(json.loads(raw.removeprefix("data: ").strip()))
        final = events[-1] if events else {}
        if final.get("stage") == "ERROR":
            raise ToolError(final.get("message", "Investigation failed"))
        payload = final.get("payload", {})
        return {
            "synthesis": final.get("message"),
            "anchor": (payload.get("primary_node") or {}).get("id"),
            "new_provisional_links": [{
                "target": c["target_node"]["name"], "relation": c["relation_type"],
                "confidence": c["confidence"], "epistemic_status": c["epistemic_status"],
            } for c in payload.get("established_connections", [])],
            "note_id": payload.get("note_id"),
            "trace": [f"{e['stage']}: {e['message']}" for e in events[:-1]],
        }
