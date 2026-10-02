import pytest
from pathlib import Path
import tempfile
from apps.api.src.graph.embedded_engine import EmbeddedGraphEngine
from apps.api.src.agents.pathfinder import ResearchPathfinder
from apps.api.src.seed.historical_seed import get_historical_seed_data

@pytest.mark.asyncio
async def test_intellectual_pathfinder():
    with tempfile.NamedTemporaryFile(suffix=".json", delete=False) as tmp:
        store_path = Path(tmp.name)

    try:
        engine = EmbeddedGraphEngine(storage_path=store_path)
        nodes, edges = get_historical_seed_data()
        for n in nodes:
            await engine.add_node(n)
        for e in edges:
            await engine.add_edge(e)

        pathfinder = ResearchPathfinder(engine)

        # Trace path from Bahdanau 2014 soft attention to Vaswani 2017 Transformer
        res = await pathfinder.find_intellectual_path("paper:bahdanau_2014", "paper:vaswani_2017")
        assert res["success"] is True
        assert res["total_hops"] >= 1
        assert res["target"]["id"] == "paper:vaswani_2017"
        assert "Attention" in res["target"]["name"]
    finally:
        if store_path.exists():
            store_path.unlink()
