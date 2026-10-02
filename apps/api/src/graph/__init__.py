from .base import BaseGraphEngine
from .embedded_engine import EmbeddedGraphEngine
from .neo4j_engine import Neo4jGraphEngine
from ..core.config import settings

_engine_instance: BaseGraphEngine = None

def get_graph_engine() -> BaseGraphEngine:
    global _engine_instance
    if _engine_instance is None:
        if settings.GRAPH_ENGINE.lower() == "neo4j":
            try:
                _engine_instance = Neo4jGraphEngine()
            except Exception as e:
                print(f"[GraphFactory] Neo4j unavailable, falling back to embedded: {e}")
                _engine_instance = EmbeddedGraphEngine()
        else:
            _engine_instance = EmbeddedGraphEngine()
    return _engine_instance
