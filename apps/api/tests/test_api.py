import pytest
from httpx import AsyncClient, ASGITransport
from apps.api.src.main import app
from apps.api.src.db.database import init_db
from apps.api.src.graph import get_graph_engine
from apps.api.src.seed.historical_seed import seed_knowledge_graph

@pytest.mark.asyncio
async def test_api_health_and_graph():
    await init_db()
    await seed_knowledge_graph(get_graph_engine())
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # Health check
        res = await client.get("/api/health")
        assert res.status_code == 200
        data = res.json()
        assert data["status"] == "healthy"

        # Graph query
        graph_res = await client.get("/api/graph")
        assert graph_res.status_code == 200
        g_data = graph_res.json()
        assert "nodes" in g_data
        assert "edges" in g_data
        assert len(g_data["nodes"]) > 0

        # Timeline query
        timeline_res = await client.get("/api/timeline")
        assert timeline_res.status_code == 200
        t_data = timeline_res.json()
        assert "periods" in t_data
        assert len(t_data["periods"]) > 0

        # MCP tools query
        mcp_res = await client.get("/api/mcp/tools")
        assert mcp_res.status_code == 200
        assert "tools" in mcp_res.json()
