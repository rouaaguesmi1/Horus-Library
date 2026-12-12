from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .core.config import settings
from .db.database import init_db
from .graph import get_graph_engine
from .seed.historical_seed import seed_knowledge_graph
from . import llm

from .api.graph_routes import router as graph_router
from .api.paper_routes import router as paper_router
from .api.concept_routes import router as concept_router
from .api.timeline_routes import router as timeline_router
from .api.connection_routes import router as connection_router
from .api.note_routes import router as note_router
from .api.agent_routes import router as agent_router
from .api.mcp_routes import router as mcp_router
from .api.profile_routes import router as profile_router
from .api.harvester_routes import router as harvester_router, get_harvester


@asynccontextmanager
async def lifespan(app: FastAPI):
    print("[Horus Server] Initializing database and knowledge graph layer...")
    await init_db()
    graph_engine = get_graph_engine()
    await seed_knowledge_graph(graph_engine)

    if settings.HARVESTER_AUTO_START:
        await get_harvester().start_continuous_harvester(settings.HARVESTER_CONTINUOUS_INTERVAL)

    stats = await graph_engine.compute_metrics()
    print(
        f"[Horus Server] Ready on port {settings.API_PORT}: {stats.get('total_nodes', 0)} nodes, "
        f"{stats.get('total_edges', 0)} edges; LLM synthesis: {llm.provider_name() or 'off'}"
    )
    yield
    await get_harvester().stop_continuous_harvester()
    print("[Horus Server] Shutting down...")


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description="Research knowledge graph of scientific history, with an agentic discovery layer and an MCP interface.",
    lifespan=lifespan
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in settings.CORS_ORIGINS.split(",") if o.strip()],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

for router in (
    graph_router, paper_router, concept_router, timeline_router, connection_router,
    note_router, agent_router, mcp_router, profile_router, harvester_router,
):
    app.include_router(router)


@app.get("/api/health")
async def health_check():
    engine = get_graph_engine()
    stats = await engine.compute_metrics()
    return {
        "status": "healthy",
        "app": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "graph_engine": type(engine).__name__,
        "graph_nodes": stats.get("total_nodes", 0),
        "graph_edges": stats.get("total_edges", 0),
        "llm_provider": llm.provider_name(),
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("apps.api.src.main:app", host="127.0.0.1", port=settings.API_PORT, reload=True)
