import json
import re
import uuid
from datetime import datetime
from typing import AsyncGenerator, Dict, Any, List, Optional

from ..graph.base import BaseGraphEngine
from ..vector.retriever import HybridRetriever
from .discovery_engine import ConnectionDiscoveryEngine
from .pathfinder import ResearchPathfinder
from ..ontology.nodes import NodeType
from ..ontology.edges import Edge, EdgeType
from ..ontology.epistemic import EpistemicStatus, ProvenanceEvidence
from ..ontology.ids import make_edge_id
from .. import llm

# Edges read "source RELATION target". For these, the source must historically precede
# the target (a mathematical basis predates what it underpins).
_DIRECTIONAL = {EdgeType.MATHEMATICAL_BASIS, EdgeType.INTRODUCES}

_SYNTHESIS_SYSTEM = (
    "You are Thoth, scribe of the Horus Library: a historian of science writing for researchers, "
    "in a clear, warm voice with at most one brief touch of Egyptian imagery. Use ONLY the facts provided. "
    "Keep documented (VERIFIED/INFERRED) relationships separate from HYPOTHESIS ones and label every "
    "hypothesis explicitly as unverified. Never invent papers, dates, authors, or quotations. "
    "If a LINEAGE is given, tell the story along that route, hop by hop and in order: it is the answer to the question. "
    "Write 2-4 short paragraphs of Markdown. Wrap entity names in [[double brackets]] exactly as given."
)


_QUESTION_WORDS = {
    "how", "did", "does", "do", "what", "which", "why", "when", "who", "where", "is", "are", "was", "were",
    "the", "a", "an", "of", "to", "and", "in", "on", "from", "into", "lead", "led", "leads", "between",
    "about", "investigate", "intellectual", "roots", "origins", "explain", "tell", "me", "its", "their",
}


def _keyword_query(question: str) -> str:
    """Turn a natural-language question into a catalog search ('cybernetics reinforcement learning')."""
    words = [w for w in re.findall(r"[A-Za-z0-9\-]+", question) if w.lower() not in _QUESTION_WORDS]
    return " ".join(words) or question


def _lineage_summary(lineage):
    if not lineage:
        return None
    return {
        "total_hops": lineage["total_hops"],
        "path_confidence": lineage["path_confidence"],
        "contains_unverified_links": lineage["contains_unverified_links"],
        "steps": [
            {
                "from": st["from_node"], "to": st["to_node"],
                "relation": (st["edge"] or {}).get("relation"),
                "status": (st["edge"] or {}).get("epistemic_status"),
                "confidence": (st["edge"] or {}).get("confidence"),
                "explanation": st["transition_explanation"],
            }
            for st in lineage["steps"]
        ],
    }


class ResearchOrchestrator:
    """
    Autonomous research agent.

    Runs PLAN → SEARCH → RETRIEVE → ANALYZE → GRAPH_QUERY → CROSS_DOMAIN_SEARCH →
    GENERATE_CANDIDATE_CONNECTIONS → VERIFY → SCORE_CONFIDENCE → STORE → EXPLAIN, emitting a
    Server-Sent Event per step. New links are stored only as INFERRED/HYPOTHESIS edges with
    provenance; nothing is promoted to VERIFIED without a researcher accepting it.
    """

    MAX_NEW_LINKS = 4

    def __init__(self, graph_engine: BaseGraphEngine):
        self.pathfinder = ResearchPathfinder(graph_engine)
        self.graph_engine = graph_engine
        self.retriever = HybridRetriever(graph_engine)
        self.discovery_engine = ConnectionDiscoveryEngine(graph_engine)

    async def execute_investigation(
        self,
        query: str,
        domain_focus: Optional[str] = None,
        persist_note: bool = True,
    ) -> AsyncGenerator[str, None]:
        run_id = f"run_{uuid.uuid4().hex[:12]}"

        def make_event(stage: str, message: str, payload: Optional[Dict[str, Any]] = None) -> str:
            evt = {
                "run_id": run_id,
                "timestamp": datetime.utcnow().isoformat(),
                "stage": stage,
                "message": message,
                "payload": payload or {}
            }
            return f"data: {json.dumps(evt, default=str)}\n\n"

        await self._record_run(run_id, query, domain_focus, status="RUNNING")
        try:
            async for event in self._investigate(query, domain_focus, persist_note, make_event, run_id):
                yield event
        except Exception as e:
            await self._record_run(run_id, query, domain_focus, status="FAILED", error=str(e))
            yield make_event("ERROR", f"Investigation failed: {e}", {"status": "FAILED"})

    async def _investigate(self, query, domain_focus, persist_note, make_event, run_id):
        # 1. PLAN
        yield make_event("PLAN", f"Decomposing research objective: '{query}'", {
            "query": query,
            "domain_focus": domain_focus or "Multi-disciplinary",
            "llm_synthesis": llm.provider_name() or "disabled (deterministic summary)"
        })

        # 2. SEARCH
        yield make_event("SEARCH", "Querying hybrid vector, lexical and PageRank index across the graph...")
        matches = await self.retriever.search(query, domain_filter=domain_focus, limit=8)
        matches = [m for m in matches if m["node"]["type"] not in (NodeType.NOTE.value, NodeType.AUTHOR.value)]

        if not matches or matches[0]["score"] < 0.35:
            yield make_event("SEARCH", f"Weak local coverage. Acquiring literature for '{query}' from OpenAlex...")
            added = await self._acquire_literature(_keyword_query(query), domain_focus)
            yield make_event("SEARCH", f"Acquired {len(added)} new papers from the open catalog.", {
                "acquired": [n.name for n in added]
            })
            if added:
                matches = await self.retriever.search(query, domain_filter=domain_focus, limit=8)
                matches = [m for m in matches if m["node"]["type"] not in (NodeType.NOTE.value, NodeType.AUTHOR.value)]

        if not matches:
            await self._record_run(run_id, query, domain_focus, status="COMPLETED", outputs={"matches": 0})
            yield make_event("EXPLAIN", (
                f"No entity in the graph or the open catalog matched '{query}'. "
                "Try different terms, or harvest the topic first."
            ), {"status": "COMPLETED", "established_connections": []})
            return

        # 3. RETRIEVE
        yield make_event("RETRIEVE", f"Anchored the inquiry on {len(matches)} entities.", {
            "top_matches": [m["node"]["name"] for m in matches[:5]],
            "anchor_node_id": matches[0]["node"]["id"],
        })
        primary = await self.graph_engine.get_node(matches[0]["node"]["id"])

        # A question that names two entities ("how did X lead to Y") is answered by the route between them
        lineage = None
        named = await self._named_entities(query)
        if len(named) >= 2:
            origin, destination = named[0], named[-1]
            yield make_event("GRAPH_QUERY", f"Tracing documented lineage from '{origin.name}' to '{destination.name}'...")
            route = await self.pathfinder.find_intellectual_path(origin.id, destination.id, max_depth=7)
            if route.get("success"):
                lineage = route
                primary = destination
                yield make_event("GRAPH_QUERY", (
                    f"Found a documented route of {route['total_hops']} hop{'s' if route['total_hops'] != 1 else ''} "
                    f"(combined confidence {round(route['path_confidence'] * 100)}%)."
                ), {"lineage_nodes": [route["steps"][0]["from_node"]["name"]] + [st["to_node"]["name"] for st in route["steps"]]})
            else:
                yield make_event("GRAPH_QUERY", f"No documented route connects them yet. {route.get('message', '')}".strip())

        # 4. ANALYZE
        yield make_event("ANALYZE", (
            f"Primary anchor: '{primary.name}' ({primary.type.value}, {primary.domain}, "
            f"{primary.temporal_anchor or 'date unknown'}). Match: {matches[0]['match_reason']}."
        ))

        # 5. GRAPH QUERY
        yield make_event("GRAPH_QUERY", f"Expanding the 2-hop neighborhood around '{primary.name}'...")
        neighborhood = await self.graph_engine.get_neighborhood(primary.id, radius=2)
        documented = await self._documented_relations(primary.id)
        yield make_event("GRAPH_QUERY", (
            f"Located {len(neighborhood['nodes'])} connected entities and {len(neighborhood['edges'])} relationships; "
            f"{len(documented)} touch the anchor directly."
        ))

        # 6–7. CROSS-DOMAIN SEARCH + CANDIDATES
        yield make_event("CROSS_DOMAIN_SEARCH", "Scanning for shared mathematical machinery and cross-domain analogies...")
        candidates = await self.discovery_engine.discover_connections_for_node(
            primary.id, target_domain=domain_focus, min_confidence=0.5
        )
        yield make_event("GENERATE_CANDIDATE_CONNECTIONS", f"Generated {len(candidates)} candidate relationships.", {
            "candidates_count": len(candidates)
        })

        # 8–9. VERIFY + SCORE
        verified: List[Dict[str, Any]] = []
        for cand in candidates[: self.MAX_NEW_LINKS * 2]:
            if len(verified) >= self.MAX_NEW_LINKS:
                break
            checked = self._verify_candidate(primary, cand)
            yield make_event("VERIFY", f"Checking [{cand['relation_type']}] → {cand['target_node']['name']}: {checked['verdict']}", {
                "relation": cand["relation_type"],
                "target": cand["target_node"]["name"],
                "confidence": checked["confidence"],
                "evidence": cand["evidence"],
                "accepted": checked["accepted"],
            })
            if checked["accepted"]:
                cand = {**cand, **checked}
                verified.append(cand)
                yield make_event("SCORE_CONFIDENCE", (
                    f"{cand['target_node']['name']}: {round(cand['confidence'] * 100)}% "
                    f"→ stored as {cand['epistemic_status']} (requires researcher review)."
                ))

        # 10. STORE
        stored_edges = []
        for cand in verified:
            relation = EdgeType(cand["relation_type"])
            source_id, target_id = cand["source_id"], cand["target_id"]
            edge = Edge(
                id=make_edge_id(source_id, relation.value, target_id, prefix="ai"),
                source=source_id,
                target=target_id,
                relation=relation,
                epistemic_status=EpistemicStatus(cand["epistemic_status"]),
                confidence=cand["confidence"],
                reasoning=cand["reasoning"],
                evidence=ProvenanceEvidence(
                    source_title=primary.name,
                    source_id=primary.id,
                    excerpt_or_proof=cand["evidence"],
                    reasoning=f"{cand['reasoning']} {cand['historical_context']}",
                    discovered_by="horus_research_agent"
                ),
                metadata={"agent_run_id": run_id, "query": query}
            )
            await self.graph_engine.add_edge(edge)
            stored_edges.append(edge.id)
        if stored_edges:
            await self.graph_engine.compute_metrics()
        yield make_event("STORE", (
            f"Stored {len(stored_edges)} provisional relationships with provenance. "
            "They appear dashed in the graph until you accept or dismiss them."
        ), {"edge_ids": stored_edges})

        # 11. EXPLAIN
        synthesis, used_llm = await self._synthesize(query, primary, documented, verified, lineage)
        note_id = await self._save_note(query, synthesis, primary.name) if persist_note else None

        await self._record_run(run_id, query, domain_focus, status="COMPLETED", outputs={
            "primary_node": primary.id, "edges": stored_edges, "note_id": note_id, "llm": used_llm,
        })
        yield make_event("EXPLAIN", synthesis, {
            "primary_node": primary.model_dump(mode="json"),
            "established_connections": verified,
            "documented_relations": documented[:8],
            "note_id": note_id,
            "lineage": _lineage_summary(lineage),
            "synthesis_source": used_llm or "deterministic",
            "status": "COMPLETED"
        })

    # ─── Steps ────────────────────────────────────────────────────────────────

    async def _named_entities(self, query: str) -> List[Any]:
        """Graph entities whose names appear verbatim in the question, in reading order (longest names win overlaps)."""
        text = f" {' '.join(re.findall(r'[a-z0-9]+', query.lower()))} "
        found = []
        for node in await self.graph_engine.list_nodes(limit=100000):
            if node.type in (NodeType.NOTE, NodeType.AUTHOR) or len(node.name) < 4:
                continue
            name = " ".join(re.findall(r"[a-z0-9]+", node.name.lower()))
            pos = text.find(f" {name} ")
            if pos >= 0:
                found.append((pos, pos + len(name), node))
        # longest first, drop overlaps; among equal names prefer the most central entity
        found.sort(key=lambda f: (-(f[1] - f[0]), -(f[2].pagerank or 0), f[0]))
        chosen = []
        for start, end, node in found:
            if all(end <= s or start >= e for s, e, _ in chosen) and all(n.name.lower() != node.name.lower() for _, _, n in chosen):
                chosen.append((start, end, node))
        chosen.sort(key=lambda f: f[0])
        return [n for _, _, n in chosen]

    async def _acquire_literature(self, query: str, domain_focus: Optional[str]):
        from ..ingestion.openalex_provider import OpenAlexProvider
        from ..ingestion.graph_writer import ingest_raw_paper

        raw_papers = await OpenAlexProvider().search(query, limit=3)
        existing = await self.graph_engine.list_nodes(limit=100000)
        added = []
        async with self.graph_engine.batch():
            for raw in raw_papers:
                node, created, _ = await ingest_raw_paper(
                    self.graph_engine, raw, domain_focus or "Computer Science", existing,
                    reasoning=f"Acquired live by the research agent for the query '{query}'.",
                )
                if created:
                    added.append(node)
        if added:
            await self.graph_engine.compute_metrics()
        return added

    async def _documented_relations(self, node_id: str) -> List[Dict[str, Any]]:
        """Existing, non-rejected relations of the anchor, strongest first."""
        relations = []
        edges = await self.graph_engine.list_edges(source_id=node_id, limit=None) + \
            await self.graph_engine.list_edges(target_id=node_id, limit=None)
        for e in edges:
            if e.metadata.get("rejected") or e.relation in (EdgeType.AUTHORED_BY, EdgeType.MENTIONS):
                continue
            # Unreviewed hypotheses are not documented lineage
            if e.epistemic_status in (EpistemicStatus.HYPOTHESIS, EpistemicStatus.SPECULATION) and not e.human_verified:
                continue
            other = await self.graph_engine.get_node(e.target if e.source == node_id else e.source)
            if not other:
                continue
            relations.append({
                "relation": e.relation.value,
                "direction": "outgoing" if e.source == node_id else "incoming",
                "other": other.name,
                "other_year": other.temporal_anchor,
                "status": e.epistemic_status.value,
                "confidence": e.confidence,
                "reasoning": e.reasoning,
            })
        relations.sort(key=lambda r: r["confidence"], reverse=True)
        return relations

    def _verify_candidate(self, primary, cand: Dict[str, Any]) -> Dict[str, Any]:
        """Sanity checks before a candidate may be stored; may re-orient or downgrade it."""
        relation = EdgeType(cand["relation_type"])
        target = cand["target_node"]
        source_id, target_id = primary.id, target["id"]
        confidence = cand["confidence"]
        status = cand["epistemic_status"]
        notes = []

        if relation in _DIRECTIONAL:
            sy, ty = primary.temporal_anchor, target.get("temporal_anchor")
            if sy is not None and ty is not None and sy > ty:
                # A basis/influence must predate what it influences: point the edge backwards in time
                source_id, target_id = target_id, primary.id
                notes.append("re-oriented to respect chronology")
            elif sy is None or ty is None:
                confidence = min(confidence, 0.64)
                status = EpistemicStatus.HYPOTHESIS.value
                notes.append("chronology unknown, downgraded to hypothesis")

        accepted = confidence >= 0.5
        verdict = ("accepted" if accepted else "below threshold") + (f" ({'; '.join(notes)})" if notes else "")
        return {
            "accepted": accepted,
            "verdict": verdict,
            "confidence": round(confidence, 3),
            "epistemic_status": status,
            "source_id": source_id,
            "target_id": target_id,
        }

    async def _synthesize(self, query, primary, documented, verified, lineage=None):
        facts = [f"Anchor: [[{primary.name}]] ({primary.type.value}, {primary.domain}, {primary.temporal_anchor or 'date unknown'}). {primary.description}"]
        if lineage:
            for st in lineage["steps"]:
                e = st["edge"] or {}
                a, b = st["from_node"], st["to_node"]
                facts.append(
                    f"LINEAGE hop {st['hop']} ({e.get('epistemic_status', 'UNKNOWN')}, {round(e.get('confidence', 0) * 100)}%): "
                    f"[[{a['name']}]] ({a.get('temporal_anchor') or 'n.d.'}) -> [[{b['name']}]] ({b.get('temporal_anchor') or 'n.d.'}). "
                    f"{st['transition_explanation']}"
                )
        for r in documented[:8]:
            arrow = f"[[{primary.name}]] -{r['relation']}-> [[{r['other']}]]" if r["direction"] == "outgoing" \
                else f"[[{r['other']}]] -{r['relation']}-> [[{primary.name}]]"
            facts.append(f"DOCUMENTED ({r['status']}, {round(r['confidence'] * 100)}%): {arrow}. {r['reasoning'] or ''}")
        for c in verified:
            facts.append(
                f"HYPOTHESIS ({c['epistemic_status']}, {round(c['confidence'] * 100)}%): [[{primary.name}]] "
                f"-{c['relation_type']}- [[{c['target_node']['name']}]]. {c['evidence']} {c['historical_context']}"
            )

        text = await llm.complete(
            _SYNTHESIS_SYSTEM,
            f"Research question: {query}\n\nFacts:\n" + "\n".join(f"- {f}" for f in facts),
        )
        if text:
            return text, llm.provider_name()

        lines = [f"**Anchor:** [[{primary.name}]] ({primary.domain}, {primary.temporal_anchor or 'date unknown'})."]
        if lineage:
            lines.append(f"\n**Documented lineage** ({lineage['total_hops']} hops, combined confidence {round(lineage['path_confidence'] * 100)}%)")
            for st in lineage["steps"]:
                lines.append(f"{st['hop']}. [[{st['from_node']['name']}]] → [[{st['to_node']['name']}]]: {st['transition_explanation']}")
        if documented:
            lines.append("\n**Documented lineage**")
            for r in documented[:6]:
                who = f"[[{r['other']}]]" + (f" ({r['other_year']})" if r["other_year"] else "")
                lines.append(f"- {r['relation'].replace('_', ' ').lower()} {'→' if r['direction'] == 'outgoing' else '←'} {who}"
                             + (f": {r['reasoning']}" if r["reasoning"] else ""))
        else:
            lines.append("\nNo documented relationships touch this entity yet.")
        if verified:
            lines.append("\n**New hypotheses (unverified, awaiting your review)**")
            for c in verified:
                lines.append(f"- [[{c['target_node']['name']}]] via {c['relation_type'].replace('_', ' ').lower()} "
                             f"({round(c['confidence'] * 100)}%): {c['evidence']}")
        else:
            lines.append("\nNo new cross-domain candidates cleared the confidence threshold.")
        return "\n".join(lines), None

    async def _save_note(self, query: str, synthesis: str, anchor_name: str) -> Optional[str]:
        """Keep the synthesis as an AI-generated note so it is reviewable and linked into the graph."""
        try:
            from ..db.database import AsyncSessionLocal
            from ..db.models import UserNote
            from ..api.note_routes import extract_wikilinks, _sync_note_into_graph

            content = f"# Agent synthesis: {query}\n\n{synthesis}\n\n---\n*Written by Thoth, the Horus Library research agent. Review before citing.*"
            note = UserNote(
                id=f"note_{uuid.uuid4().hex[:12]}",
                user_id="default_user",
                title=f"Agent: {query[:120]}",
                content=content,
                is_ai_generated=True,
                linked_entities=extract_wikilinks(content),
                tags=["agent-synthesis", anchor_name[:40]],
            )
            async with AsyncSessionLocal() as db:
                db.add(note)
                await db.commit()
            await _sync_note_into_graph(note)
            return note.id
        except Exception as e:
            print(f"[Agent] Could not save synthesis note: {e}")
            return None

    async def _record_run(self, run_id, query, domain_focus, status, outputs=None, error=None):
        try:
            from ..db.database import AsyncSessionLocal
            from ..db.models import AgentRun
            async with AsyncSessionLocal() as db:
                run = await db.get(AgentRun, run_id)
                if run is None:
                    run = AgentRun(
                        run_id=run_id, agent_name="horus_research_agent", task_description=query,
                        inputs={"query": query, "domain": domain_focus},
                    )
                    db.add(run)
                run.status = status
                if outputs is not None:
                    run.outputs = outputs
                if error:
                    run.error_message = error
                if status in ("COMPLETED", "FAILED"):
                    run.completed_at = datetime.utcnow()
                await db.commit()
        except Exception as e:
            print(f"[Agent] Could not record run {run_id}: {e}")
