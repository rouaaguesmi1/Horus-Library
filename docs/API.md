# API reference

All endpoints live under `http://127.0.0.1:8000/api`. Interactive documentation with request and response schemas is served at `http://127.0.0.1:8000/docs`.

Errors use FastAPI's format: a non-2xx status with `{"detail": "..."}`.

---

## Health

- `GET /api/health`: status, graph engine, node and edge counts, active LLM provider (or `null`).

## Graph

- `GET /api/graph?domain=&node_type=&year_min=&year_max=&limit=500`: the most central nodes (by PageRank, up to `limit`, max 5000) and every edge between them. `truncated` is true when nodes were left out; `metrics` holds the full totals.
- `GET /api/graph/stats`: totals and whether PageRank is computed.
- `GET /api/graph/domains`: domains with entity counts.
- `GET /api/graph/nodes/{id}` / `DELETE /api/graph/nodes/{id}`: one node / remove a node and its edges.
- `POST /api/graph/nodes`: create a user-defined node (`name`, `type`, `domain`, `description`, `temporal_anchor`, `subfields`).
- `GET /api/graph/neighborhood/{id}?radius=1`: subgraph around a node.
- `POST /api/graph/path` `{source_id, target_id, max_depth}`: documented lineage. On failure returns `success: false`, a `message`, and an optional labelled `hypothesis`; it never fabricates a path. Rejected links are ignored.
- `POST /api/graph/bridges` `{domain_a, domain_b}`: entities linked to both domains, with `evidence_type` (`GRAPH_TOPOLOGY` or the weaker `TEXTUAL_MENTION`).

## Papers and ingestion

- `GET /api/papers`: papers in the graph.
- `POST /api/papers/search` `{query, domain?}`: hybrid search.
- `POST /api/papers/ingest` `{identifier_or_query, source_type: "auto", domain}`: add one paper. `auto` detects DOIs (OpenAlex, then Crossref), arXiv IDs or URLs, and PubMed IDs written as `PMID: 123` or a pubmed.ncbi.nlm.nih.gov URL, and otherwise searches OpenAlex by title. `source_type: "pubmed"` also accepts a bare PMID. Returns `ingested` or `already_exists`; `404` if nothing matched.
- `POST /api/papers/upload-pdf` (multipart `file`, `domain`): add a PDF (max 50 MB). Extracts the title, abstract, equations and references.
- `GET /api/papers/{id}`: paper with connected concepts and citation edges.

## Concepts

- `GET /api/concepts`, `GET /api/concepts/{id}`: concept listing and details.

## Connections (human in the loop)

- `GET /api/connections/discover?node_id=&target_domain=&min_confidence=0.5&limit=`: candidate links that are not yet in the graph.
- `GET /api/connections/contradictions?node_id=`: critiques, contradictions, supporting evidence, and suggested inquiries.
- `POST /api/connections/feedback` `{edge_id, action: ACCEPT|REJECT|ADJUST_CONFIDENCE, adjusted_confidence?, user_notes?}`: ACCEPT makes a link VERIFIED; REJECT keeps it as SPECULATION at 5% (so the agent does not propose it again) and pathfinding skips it.
- `POST /api/connections` `{source_id, target_id, relation, reasoning, confidence, epistemic_status?, from_candidate?, evidence?}`: add a link yourself, or accept a discovery candidate (which keeps its candidate status).
- `DELETE /api/connections/{edge_id}`.

## Timeline

- `GET /api/timeline?start_year=&end_year=&domain=`: entities by decade and by named period.

## Notes

- `GET /api/notes?q=&tag=`, `GET /api/notes/{id}` (includes backlinks and `resolved_links`).
- `POST /api/notes` `{title, content, tags}` / `PUT /api/notes/{id}` / `DELETE /api/notes/{id}`.
- Each note is mirrored into the graph as a `Note` node with `MENTIONS` edges to every `[[wikilinked]]` entity that exists. `resolved_links` maps each link to a node ID, or `null` if no entity matched.

## Research agent

- `GET /api/agent/stream?query=&domain=&save_note=true`: Server-Sent Events. Stages: `PLAN, SEARCH, RETRIEVE, ANALYZE, GRAPH_QUERY, CROSS_DOMAIN_SEARCH, GENERATE_CANDIDATE_CONNECTIONS, VERIFY, SCORE_CONFIDENCE, STORE, EXPLAIN` (or `ERROR`). The stream ends after `EXPLAIN`/`ERROR`; clients should close the EventSource there to avoid an automatic reconnect re-running the job.
- `GET /api/agent/status`: LLM provider in use, if any.
- `GET /api/agent/runs`: recent runs.

## Harvester

- `GET /api/harvester/status`: counters, continuous-mode state, last error, recent activity.
- `POST /api/harvester/harvest-topic` `{topic, domain, max_papers, source: all|openalex|arxiv|semantic_scholar|pubmed, crawl_citations, depth, filters}`. `domain` is any field name; papers are filed under it.
- `GET /api/harvester/stream?topic=&domain=&max_papers=&source=&crawl_citations=` plus the filter parameters below: the same harvest as SSE (`CONNECT, RETRIEVE, INGEST, DEDUPLICATE, CITE, COMPLETE, ERROR`). Sources skipped because of a filter are reported as `RETRIEVE` messages.
- `GET /api/harvester/topics`, `PUT /api/harvester/topics` `{topics: [{topic, domain}]}`, `POST /api/harvester/topics/reset`: the list the continuous harvest cycles through, saved to `apps/api/data/harvest_topics.json`.

### Harvest filters

`filters` in the JSON body (or query parameters on `/stream`):

| Filter | Query parameter | OpenAlex | arXiv | Semantic Scholar | PubMed |
|---|---|---|---|---|---|
| `year_from`, `year_to` | `year_from`, `year_to` | native | submission date | native | publication date |
| `min_citations` | `min_citations` | native | skipped (no counts) | native | skipped (no counts) |
| `open_access` | `open_access=true` | native | always open | native | free full text |
| `author` | `author` | native | surname (`au:`) | checked on results | native (`[au]`) |
| `subject` | `subject` | resolved to a field, subfield or topic | `cat:` for codes like `q-bio.NC`, otherwise search words | its fields of study, otherwise search words | MeSH heading or title/abstract |
| `work_type` (`article`, `review`, `preprint`) | `work_type` | native | preprints only | articles and reviews only | publication type |

Every result is checked against the filters again before it is added, whatever the source could filter itself.
- `POST /api/harvester/crawl-citations` `{paper_id, max_depth}`: link references and citing works from OpenAlex.
- `POST /api/harvester/continuous/start` `{interval_seconds}` / `POST /api/harvester/continuous/stop`.

## Profile

- `GET /api/profile`, `POST /api/profile/bookmarks`, `POST /api/profile/hypotheses`.

## MCP

- `POST /api/mcp` (Streamable HTTP), `POST /api/mcp/rpc` (JSON-RPC, batches allowed), `GET /api/mcp/tools`. See [MCP.md](MCP.md).
