# MODEL CONTEXT PROTOCOL (MCP) INTEGRATION

Horus Library natively exposes its research tools via the **Model Context Protocol (MCP)**, allowing any MCP-compliant client (Claude Desktop, Antigravity, Cursor, or custom autonomous agents) to interact with the scientific knowledge graph.

---

## 1. Supported MCP Transports

- **SSE Transport (Server-Sent Events)**: `/api/mcp/sse`
- **JSON-RPC 2.0 Direct Handler**: `/api/mcp/rpc`

---

## 2. Standard MCP Tools Catalog

| Tool Name | Parameters | Return Schema | Description |
| :--- | :--- | :--- | :--- |
| `paper_search` | `query: str`, `domain?: str`, `year_min?: int`, `year_max?: int`, `limit?: int` | `List[PaperRecord]` | Hybrid search over papers (semantic + lexical + citations). |
| `paper_fetch` | `paper_id: str` | `PaperDetail` | Full structured representation of paper with claims, equations, and references. |
| `paper_ingest` | `source: str` (url, doi, arxiv_id, or pdf) | `IngestionResult` | Automated extraction, entity identification, and graph node creation. |
| `graph_query` | `cypher_or_dsl: str`, `params?: dict` | `GraphResult` | Execute graph pattern queries across the multi-relational knowledge layer. |
| `graph_neighborhood` | `node_id: str`, `radius: int`, `relation_types?: List[str]` | `Subgraph` | Progressive expansion of node neighborhood. |
| `find_intellectual_path`| `start_node_id: str`, `end_node_id: str`, `max_depth?: int` | `List[PathStep]` | Dijkstra/A* path discovery through conceptual, mathematical, and citation links. |
| `find_cross_domain_bridges`| `domain_a: str`, `domain_b: str`, `min_confidence?: float` | `List[BridgeEntity]` | Identifies connector papers, mathematical analogies, and shared concepts. |
| `discover_hidden_connections`| `node_id: str`, `target_domain?: str` | `List[CandidateConnection]` | AI connection engine discovering non-obvious analogical or mechanistic relationships. |
| `evidence_check` | `source_id: str`, `target_id: str`, `relation: str` | `EvidenceRecord` | Evaluates textual excerpts, proofs, and citation provenance for an edge. |
| `timeline_query` | `start_year: int`, `end_year: int`, `domain?: str`, `concept?: str` | `TimelineSlice` | Chronologically ordered milestones, conceptual shifts, and paradigm changes. |
| `contradiction_search`| `concept_or_claim_id: str` | `ContradictionReport` | Locates dialectical opposition, refutations, and competing empirical claims. |
| `note_create` | `title: str`, `content_markdown: str`, `linked_entities?: List[str]` | `NoteRecord` | Saves an Obsidian-style research note with bidirectional graph backlinks. |
| `note_search` | `query: str`, `tags?: List[str]` | `List[NoteRecord]` | Full-text and backlink search across user and AI research notes. |
