import os
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .core.config import settings
from .db.database import init_db
from .graph import get_graph_engine
from .seed.historical_seed import seed_knowledge_graph

from .api.graph_routes import router as graph_router
from .api.paper_routes import router as paper_router
from .api.concept_routes import router as concept_router
from .api.timeline_routes import router as timeline_router
from .api.connection_routes import router as connection_router
from .api.note_routes import router as note_router
from .api.agent_routes import router as agent_router
from .api.mcp_routes import router as mcp_router
from .api.profile_routes import router as profile_router
from .api.harvester_routes import router as harvester_router

@asynccontextmanager
async def lifespan(app: FastAPI):
    print("[Horus Server] Initializing database and knowledge graph layer...")
    await init_db()
    graph_engine = get_graph_engine()
    await seed_knowledge_graph(graph_engine)
    print(f"[Horus Server] Ready on port {settings.API_PORT}")
    yield
    print("[Horus Server] Shutting down...")

app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description="JARVIS for Scientific History — Agentic AI Research Knowledge Graph",
    lifespan=lifespan
)

# Enable CORS for local web interface
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register routes
app.include_router(graph_router)
app.include_router(paper_router)
app.include_router(concept_router)
app.include_router(timeline_router)
app.include_router(connection_router)
app.include_router(note_router)
app.include_router(agent_router)
app.include_router(mcp_router)
app.include_router(profile_router)
app.include_router(harvester_router)

@app.get("/api/health")
async def health_check():
    engine = get_graph_engine()
    stats = await engine.compute_metrics()
    return {
        "status": "healthy",
        "app": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "graph_nodes": stats.get("total_nodes", 0),
        "graph_edges": stats.get("total_edges", 0)
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("apps.api.src.main:app", host="127.0.0.1", port=settings.API_PORT, reload=True)
