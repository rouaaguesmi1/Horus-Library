# API SPECIFICATION

The Horus Library API provides typed RESTful endpoints and Server-Sent Events (SSE) for real-time agent observability.

---

## 1. Graph Endpoints

- `GET /api/graph`: Returns the global or filtered knowledge graph (`nodes`, `edges`, `metrics`).
- `GET /api/graph/neighborhood/{node_id}`: Returns immediate subgraph within radius $k$.
- `GET /api/graph/stats`: Network statistics (PageRank, centrality, community clusters).
- `POST /api/graph/path`: Computes the intellectual path between `start_node_id` and `end_node_id`.
- `POST /api/graph/bridges`: Computes bridging nodes connecting two distinct domains.

---

## 2. Paper & Ingestion Endpoints

- `GET /api/papers`: Paginated list of ingested papers with domain and temporal filters.
- `GET /api/papers/{paper_id}`: Detailed paper record with full text, claims, equations, and references.
- `POST /api/papers/ingest`: Ingests a new paper via arXiv ID, DOI, or direct file upload.
- `POST /api/papers/search`: Hybrid search across papers (vector + BM25 + citation graph).

---

## 3. Concept & Connection Endpoints

- `GET /api/concepts`: Query concepts by domain, taxonomy, or epistemic status.
- `GET /api/concepts/{concept_id}`: Concept deep-dive with mathematical roots, cognitive analogies, and lineage.
- `GET /api/connections/discover`: Discovers candidate connections between two concepts or fields.
- `POST /api/connections/verify`: Human-in-the-loop action to accept, reject, or annotate an edge.
- `GET /api/connections/contradictions`: Lists opposing claims or disputing papers for a concept.

---

## 4. Timeline Endpoints

- `GET /api/timeline`: Returns milestone events, papers, and conceptual breakthroughs across decades.
- `GET /api/timeline/evolution`: Traces a specific lineage over time (e.g. Cybernetics $\to$ RL $\to$ Foundation Models).

---

## 5. Notes & Research Workspace

- `GET /api/notes`: Lists all Obsidian-style research notes with tags and backlink counts.
- `GET /api/notes/{note_id}`: Returns note content, metadata, linked entities, and backlinks.
- `POST /api/notes`: Creates or updates a note (supports Markdown with `[[Wikilinks]]`).
- `DELETE /api/notes/{note_id}`: Deletes a note.

---

## 6. Agent Execution & Streaming

- `POST /api/agent/investigate`: Initiates an autonomous agent investigation for a research query.
- `GET /api/agent/stream/{run_id}`: Server-Sent Events (SSE) channel streaming thoughts, tool calls, and discovered connections.

---

## 7. Model Context Protocol (MCP)

- `POST /api/mcp/rpc`: JSON-RPC 2.0 endpoint implementing MCP tool execution.
- `GET /api/mcp/sse`: SSE endpoint for MCP sessions.
