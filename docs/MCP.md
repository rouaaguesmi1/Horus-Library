# Model Context Protocol (MCP) integration

Horus Library exposes its research tools over the **Model Context Protocol**, so MCP clients (Claude Desktop, Claude Code, Cursor, custom agents) can search the graph, trace lineages and write notes.

The MCP server runs inside the API process. Start the API first (`.\start.ps1` or uvicorn on port 8000).

---

## 1. Transports

| Transport | Endpoint | Use it for |
| :--- | :--- | :--- |
| Streamable HTTP (JSON responses) | `POST /api/mcp` | Clients that connect to an MCP URL directly |
| Plain JSON-RPC 2.0 | `POST /api/mcp/rpc` | Scripts and testing; also accepts batches |
| stdio bridge | `apps/api/mcp_stdio.py` | Clients that launch MCP servers as a subprocess |

Notes:

- Supported protocol versions: `2025-06-18`, `2025-03-26`, `2024-11-05` (negotiated in `initialize`).
- Notifications (requests without an `id`) get HTTP `202` with no body.
- `GET /api/mcp` returns `405`: the server does not open server-initiated streams.
- `GET /api/mcp/tools` lists the tool catalog as plain JSON, which is handy for debugging.

### stdio bridge configuration (Claude Desktop, Cursor)

```json
{
  "mcpServers": {
    "horus-library": {
      "command": "C:/path/to/Horus Library/.venv/Scripts/python.exe",
      "args": ["C:/path/to/Horus Library/apps/api/mcp_stdio.py"]
    }
  }
}
```

The bridge forwards each JSON-RPC message to `http://127.0.0.1:8000/api/mcp`; set `HORUS_MCP_URL` to point it elsewhere. Proxying keeps a single process writing the graph store.

### Direct HTTP configuration (Claude Code)

```powershell
claude mcp add --transport http horus-library http://127.0.0.1:8000/api/mcp
```

---

## 2. Tools

Tool results are returned as JSON text content. Failures (unknown node, bad arguments, provider outage) come back as a tool result with `isError: true` and a readable message, not as a protocol error.

| Tool | Arguments (`?` = optional) | What it does |
| :--- | :--- | :--- |
| `paper_search` | `query`, `domain?`, `limit?` | Hybrid semantic + lexical + PageRank search over papers, concepts, algorithms and people. |
| `paper_fetch` | `node_id` | Full record for one node plus its direct relationships, with reasoning and epistemic status. |
| `paper_ingest` | `identifier_or_query`, `domain?` | Fetch a paper by arXiv ID, DOI or title from arXiv/OpenAlex/Crossref and add it with its authors and concepts. |
| `graph_neighborhood` | `node_id`, `radius?` (1–3) | Subgraph around a node. |
| `find_intellectual_path` | `source_id`, `target_id`, `max_depth?` | Shortest documented lineage with an explanation per hop. Says so plainly when no path exists, and offers a labelled, unverified bridge hypothesis instead of inventing one. |
| `find_cross_domain_bridges` | `domain_a`, `domain_b`, `top_k?` | Entities linked to both disciplines. |
| `discover_hidden_connections` | `node_id`, `target_domain?`, `min_confidence?` | Candidate links not yet in the graph. Results are hypotheses, not facts. |
| `contradiction_search` | `node_id` | Recorded critiques, contradictions and supporting evidence. |
| `timeline_query` | `start_year?`, `end_year?`, `domain?`, `limit?` | Entities in chronological order. |
| `list_domains` | none | Domains in the graph with entity counts. |
| `note_create` | `title`, `content_markdown`, `tags?` | Save a Markdown note; `[[Entity Name]]` wikilinks are linked to matching nodes. Marked as AI-generated. |
| `note_search` | `query`, `limit?` | Full-text search across notes. |
| `run_investigation` | `query`, `domain?` | Run the research agent end to end; proposed links are stored as INFERRED/HYPOTHESIS for human review. |

---

## 3. Example

```powershell
$body = '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"find_intellectual_path","arguments":{"source_id":"math:bellman_equation","target_id":"concept:ai_agent"}}}'
Invoke-RestMethod -Method Post -Uri http://127.0.0.1:8000/api/mcp -ContentType 'application/json' -Body $body
```
