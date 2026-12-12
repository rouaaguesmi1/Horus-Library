import os
from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic import Field

# apps/api/src/core/config.py → repository root is four levels up
_API_DIR = Path(__file__).resolve().parent.parent.parent
_REPO_ROOT = _API_DIR.parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        # The repo-root .env applies wherever the server is launched from
        env_file=(str(_REPO_ROOT / ".env"), ".env"),
        env_file_encoding="utf-8",
        extra="ignore"
    )

    APP_NAME: str = "Horus Library"
    APP_VERSION: str = "1.0.0"
    ENVIRONMENT: str = "development"
    LOG_LEVEL: str = "INFO"
    API_PORT: int = 8000
    WEB_PORT: int = 5173

    # Database
    DATABASE_URL: str = f"sqlite+aiosqlite:///{(_REPO_ROOT / 'horus_data.db').as_posix()}"
    
    # Graph Engine
    GRAPH_ENGINE: str = "embedded"  # 'embedded' or 'neo4j'
    NEO4J_URI: str = "bolt://localhost:7687"
    NEO4J_USERNAME: str = "neo4j"
    NEO4J_PASSWORD: str = "scientific_history"

    # AI Model Providers
    DEFAULT_LLM_PROVIDER: str = "openrouter"
    OPENROUTER_API_KEY: str = ""
    OPENROUTER_MODEL: str = "anthropic/claude-3.5-sonnet"
    OPENROUTER_FAST_MODEL: str = "openai/gpt-4o-mini"
    OPENROUTER_EMBED_MODEL: str = "text-embedding-3-small"
    
    OLLAMA_BASE_URL: str = "http://localhost:11434"
    OLLAMA_MODEL: str = "llama3.2"

    # Storage Paths
    BASE_DIR: Path = _API_DIR
    STORAGE_DIR: Path = BASE_DIR / "data" / "artifacts"
    CACHE_DIR: Path = BASE_DIR / "data" / "cache"
    GRAPH_STORAGE_PATH: Path = BASE_DIR / "data" / "graph_store.json"

    # Browser origins allowed to call the API directly (the Vite dev server proxies /api)
    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"

    # MCP
    MCP_SERVER_ENABLED: bool = True

    # External paper APIs
    SEMANTIC_SCHOLAR_API_KEY: str = ""
    NCBI_API_KEY: str = ""  # optional: raises PubMed's limit from 3 to 10 requests/second
    # Optional contact address sent to OpenAlex to use its faster "polite pool"
    OPENALEX_MAILTO: str = ""

    # Endless harvester
    HARVESTER_AUTO_START: bool = False
    HARVESTER_CONTINUOUS_INTERVAL: int = 60

    # Optional LLM synthesis. When no provider is reachable the agent falls back to
    # deterministic, template-based explanations, so everything works offline.
    LLM_TIMEOUT_SECONDS: float = 45.0

settings = Settings()

# Ensure data directories exist
settings.STORAGE_DIR.mkdir(parents=True, exist_ok=True)
settings.CACHE_DIR.mkdir(parents=True, exist_ok=True)
