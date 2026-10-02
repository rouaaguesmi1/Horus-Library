import os
from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic import Field

class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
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
    DATABASE_URL: str = "sqlite+aiosqlite:///./horus_data.db"
    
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
    BASE_DIR: Path = Path(__file__).resolve().parent.parent.parent
    STORAGE_DIR: Path = BASE_DIR / "data" / "artifacts"
    CACHE_DIR: Path = BASE_DIR / "data" / "cache"
    GRAPH_STORAGE_PATH: Path = BASE_DIR / "data" / "graph_store.json"

    # MCP
    MCP_SERVER_ENABLED: bool = True

settings = Settings()

# Ensure data directories exist
settings.STORAGE_DIR.mkdir(parents=True, exist_ok=True)
settings.CACHE_DIR.mkdir(parents=True, exist_ok=True)
