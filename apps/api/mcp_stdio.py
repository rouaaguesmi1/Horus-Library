"""
stdio ↔ HTTP bridge for MCP clients that launch servers as a subprocess
(Claude Desktop, Cursor, ...).

It forwards each JSON-RPC line from stdin to the running Horus API
(POST {HORUS_MCP_URL}, default http://127.0.0.1:8000/api/mcp) and writes the reply to
stdout. Proxying, rather than loading the graph in this process, keeps a single
writer for the graph store.

Client configuration example:
    {
      "mcpServers": {
        "horus-library": {
          "command": "C:/path/to/Horus Library/.venv/Scripts/python.exe",
          "args": ["C:/path/to/Horus Library/apps/api/mcp_stdio.py"]
        }
      }
    }
Start the API first (start.ps1 or uvicorn).
"""
import json
import os
import sys

import httpx

URL = os.environ.get("HORUS_MCP_URL", "http://127.0.0.1:8000/api/mcp")


def _error(req_id, message: str) -> dict:
    return {"jsonrpc": "2.0", "id": req_id, "error": {"code": -32603, "message": message}}


def main() -> None:
    # Use UTF-8 on stdio regardless of the Windows console code page
    sys.stdin.reconfigure(encoding="utf-8")
    sys.stdout.reconfigure(encoding="utf-8")

    with httpx.Client(timeout=300.0) as client:
        for line in sys.stdin:
            line = line.strip()
            if not line:
                continue
            try:
                message = json.loads(line)
            except json.JSONDecodeError:
                reply = {"jsonrpc": "2.0", "id": None, "error": {"code": -32700, "message": "Parse error"}}
                sys.stdout.write(json.dumps(reply) + "\n")
                sys.stdout.flush()
                continue

            req_id = message.get("id") if isinstance(message, dict) else None
            try:
                resp = client.post(URL, json=message)
                reply = resp.json() if resp.status_code != 202 and resp.content else None
            except httpx.ConnectError:
                reply = _error(req_id, f"Horus API is not running at {URL}. Start it with start.ps1 first.")
            except Exception as e:  # keep the bridge alive whatever happens
                reply = _error(req_id, f"Bridge error: {e}")

            # Notifications never get a reply
            if reply is not None and req_id is not None:
                sys.stdout.write(json.dumps(reply, ensure_ascii=False) + "\n")
                sys.stdout.flush()


if __name__ == "__main__":
    main()
