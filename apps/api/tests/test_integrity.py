"""Regression tests for data-integrity and correctness fixes."""
import json
import tempfile
from pathlib import Path

import pytest
from httpx import AsyncClient, ASGITransport

from apps.api.src.main import app
from apps.api.src.db.database import init_db
from apps.api.src.graph import get_graph_engine
from apps.api.src.graph.embedded_engine import EmbeddedGraphEngine
from apps.api.src.seed.historical_seed import seed_knowledge_graph, get_full_seed_data
from apps.api.src.agents.pathfinder import ResearchPathfinder
from apps.api.src.ingestion.base import RawPaper
from apps.api.src.ingestion.graph_writer import ingest_raw_paper
from apps.api.src.ontology.ids import make_edge_id
from apps.api.src.ontology.nodes import Node, NodeType
from apps.api.src.ontology.edges import Edge, EdgeType
from apps.api.src.vector.embeddings import LocalEmbeddingService


def _temp_engine() -> EmbeddedGraphEngine:
    return EmbeddedGraphEngine(storage_path=Path(tempfile.mkdtemp()) / "g.json")


@pytest.fixture
async def client():
    await init_db()
    await seed_knowledge_graph(get_graph_engine())
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as c:
        yield c


def test_edge_ids_do_not_collide_for_shared_prefixes():
    # Old IDs used source[:8]/target[:8]: "paper:ab" and "concept:" for all of these
    ids = {make_edge_id("paper:ab12cd34", "USES", f"concept:{name}") for name in ("attention", "entropy", "memory")}
    assert len(ids) == 3
    assert make_edge_id("a", "USES", "b") == make_edge_id("a", "USES", "b")


def test_embeddings_are_stable_across_processes():
    import subprocess, sys
    code = "from apps.api.src.vector.embeddings import LocalEmbeddingService as L; print(sum(i*v for i,v in enumerate(L.get_embedding('self attention transformer'))))"
    outs = {subprocess.run([sys.executable, "-c", code], capture_output=True, text=True, check=True).stdout for _ in range(2)}
    assert len(outs) == 1
    local = sum(i * v for i, v in enumerate(LocalEmbeddingService.get_embedding("self attention transformer")))
    assert abs(float(outs.pop()) - local) < 1e-6


async def test_ingest_keeps_every_author_and_concept_link():
    engine = _temp_engine()
    raw = RawPaper(
        title="A Study of Attention", authors=["Ada Lovelace", "Alan Turing", "Grace Hopper"], year=2020,
        abstract="We study attention.", metadata={"concepts": ["Attention", "Entropy", "Memory"]},
    )
    paper, created, edges = await ingest_raw_paper(engine, raw, "Deep Learning", [], reasoning="test")
    assert created
    out = await engine.list_edges(source_id=paper.id, limit=None)
    assert sum(e.relation == EdgeType.AUTHORED_BY for e in out) == 3
    assert sum(e.relation == EdgeType.USES for e in out) == 3

    again, created_again, _ = await ingest_raw_paper(engine, raw, "Deep Learning", await engine.list_nodes(limit=1000), reasoning="test")
    assert not created_again and again.id == paper.id


async def test_repointing_an_edge_leaves_no_ghost():
    engine = _temp_engine()
    for nid in ("a", "b", "c"):
        await engine.add_node(Node(id=nid, type=NodeType.CONCEPT, name=nid, description=nid))
    await engine.add_edge(Edge(id="e1", source="a", target="b", relation=EdgeType.USES))
    await engine.add_edge(Edge(id="e1", source="a", target="c", relation=EdgeType.USES))
    assert not engine.graph.has_edge("a", "b")
    assert engine.graph.has_edge("a", "c")


async def test_batch_writes_once_and_store_is_valid_json():
    engine = _temp_engine()
    async with engine.batch():
        for i in range(20):
            await engine.add_node(Node(id=f"n{i}", type=NodeType.CONCEPT, name=f"n{i}", description=""))
        assert not engine.storage_path.exists()
    data = json.loads(engine.storage_path.read_text(encoding="utf-8"))
    assert len(data["nodes"]) == 20


async def test_seed_lineage_paths_exist():
    engine = _temp_engine()
    await seed_knowledge_graph(engine)
    finder = ResearchPathfinder(engine)
    res = await finder.find_intellectual_path("field:cybernetics", "concept:ai_agent")
    assert res["success"]
    # Bellman's book → equation → Q-learning/RL → LLM agents → ReAct: a real multi-hop lineage
    res = await finder.find_intellectual_path("paper:bellman_1957", "paper:yao_2023")
    assert res["success"] and res["total_hops"] >= 3
    assert all(step["edge"] for step in res["steps"])
    res = await finder.find_intellectual_path("paper:mcculloch_pitts_1943", "field:deep_learning")
    assert res["success"]

    # Seeding twice adds nothing
    before = len(engine.edges_dict)
    await seed_knowledge_graph(engine)
    assert len(engine.edges_dict) == before


async def test_seed_edges_reference_existing_nodes():
    nodes, edges = get_full_seed_data()
    ids = {n.id for n in nodes}
    missing = [(e.id, e.source, e.target) for e in edges if e.source not in ids or e.target not in ids]
    assert not missing


async def test_pathfinder_reports_missing_path_instead_of_inventing_one():
    engine = _temp_engine()
    for nid in ("x", "y"):
        await engine.add_node(Node(id=nid, type=NodeType.CONCEPT, name=nid, description=nid))
    res = await ResearchPathfinder(engine).find_intellectual_path("x", "y")
    assert res["success"] is False
    assert "steps" not in res


async def test_notes_update_in_place_and_link_into_graph(client):
    created = (await client.post("/api/notes", json={"title": "Lineage", "content": "See [[Attention Is All You Need]]"})).json()
    note_id = created["note"]["id"]
    assert created["note"]["resolved_links"]["Attention Is All You Need"] == "paper:vaswani_2017"

    before = len((await client.get("/api/notes")).json()["notes"])
    res = await client.put(f"/api/notes/{note_id}", json={"content": "Now about [[Shannon Entropy]]"})
    assert res.status_code == 200
    assert len((await client.get("/api/notes")).json()["notes"]) == before

    engine = get_graph_engine()
    targets = {e.target for e in await engine.list_edges(source_id=f"node_{note_id}", limit=None)}
    assert targets == {"math:entropy"}

    assert (await client.delete(f"/api/notes/{note_id}")).status_code == 200
    assert await engine.get_node(f"node_{note_id}") is None


async def test_mcp_protocol(client):
    init = (await client.post("/api/mcp", json={"jsonrpc": "2.0", "id": 1, "method": "initialize",
                                                "params": {"protocolVersion": "2025-06-18", "capabilities": {}, "clientInfo": {"name": "t", "version": "1"}}})).json()
    assert init["result"]["protocolVersion"] == "2025-06-18"

    note = await client.post("/api/mcp", json={"jsonrpc": "2.0", "method": "notifications/initialized"})
    assert note.status_code == 202 and not note.content

    tools = (await client.post("/api/mcp", json={"jsonrpc": "2.0", "id": 2, "method": "tools/list"})).json()
    names = {t["name"] for t in tools["result"]["tools"]}
    assert {"paper_search", "find_intellectual_path", "note_create", "run_investigation"} <= names

    call = (await client.post("/api/mcp", json={"jsonrpc": "2.0", "id": 3, "method": "tools/call",
                                                "params": {"name": "paper_search", "arguments": {"query": "transformer"}}})).json()
    assert call["result"]["isError"] is False
    assert json.loads(call["result"]["content"][0]["text"])["results"]

    bad = (await client.post("/api/mcp", json={"jsonrpc": "2.0", "id": 4, "method": "tools/call",
                                               "params": {"name": "paper_fetch", "arguments": {"node_id": "nope"}}})).json()
    assert bad["result"]["isError"] is True


async def test_agent_stream_completes_offline(client):
    async with client.stream("GET", "/api/agent/stream", params={"query": "Transformer Architecture", "save_note": "false"}) as res:
        events = [json.loads(line[6:]) async for line in res.aiter_lines() if line.startswith("data: ")]
    stages = [e["stage"] for e in events]
    assert stages[0] == "PLAN" and stages[-1] == "EXPLAIN"
    assert events[-1]["payload"]["primary_node"]["id"] == "arch:transformer"
    # Agent-created links are never stored as VERIFIED
    for eid in next(e for e in events if e["stage"] == "STORE")["payload"]["edge_ids"]:
        assert (await get_graph_engine().get_edge(eid)).epistemic_status.value != "VERIFIED"


async def test_graph_endpoint_returns_all_edges_between_returned_nodes(client):
    data = (await client.get("/api/graph", params={"limit": 5000})).json()
    engine = get_graph_engine()
    ids = {n["id"] for n in data["nodes"]}
    expected = [e for e in engine.edges_dict.values() if e.source in ids and e.target in ids]
    assert len(data["edges"]) == len(expected)
