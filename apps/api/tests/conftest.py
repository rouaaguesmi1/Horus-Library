"""
Point the app at throwaway storage before anything imports it, so the test suite never
reads or modifies the real graph store or database.
"""
import os
import tempfile
from pathlib import Path

_TMP = Path(tempfile.mkdtemp(prefix="horus_tests_"))
os.environ["GRAPH_STORAGE_PATH"] = str(_TMP / "graph_store.json")
os.environ["DATABASE_URL"] = f"sqlite+aiosqlite:///{(_TMP / 'test.db').as_posix()}"
os.environ["STORAGE_DIR"] = str(_TMP / "artifacts")
os.environ["CACHE_DIR"] = str(_TMP / "cache")
os.environ["GRAPH_ENGINE"] = "embedded"
os.environ["DEFAULT_LLM_PROVIDER"] = "none"
os.environ["HARVESTER_AUTO_START"] = "false"
