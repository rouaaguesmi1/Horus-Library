# HORUS LIBRARY: RESEARCH KNOWLEDGE GRAPH ARCHITECTURE
## "JARVIS for Scientific History" — System Architecture & Specification

Horus Library is a production-grade, open-source-first research intelligence platform designed to uncover the living intellectual lineage connecting mathematics, logic, cybernetics, computer science, neuroscience, cognitive science, and artificial intelligence.

Rather than acting as a static paper repository, Horus models scientific discovery as an **evolving, temporal, multi-layered knowledge graph** where ideas, claims, mechanisms, mathematical foundations, and historical paradigms are explicitly connected with rigorous epistemic provenance.

---

## 1. High-Level Architecture Overview

```
 ┌─────────────────────────────────────────────────────────────────────────────┐
 │                         HORUS RESEARCH WORKSTATION                          │
 │      (React + Vite + TypeScript + Tailwind + react-force-graph + Lucide)    │
 ├─────────────────────────────────────────────────────────────────────────────┤
 │ • 3-Pane Research IDE (Document / Graph / Intelligence Inspector)          │
 │ • JARVIS Natural Language Command Bar (Ctrl+K Intent Dispatcher)            │
 │ • Interactive Force-Directed Knowledge Graph (Epistemic Status Badges)      │
 │ • Bi-directional Obsidian-style Markdown Notes ([[Wikilinks]] & Backlinks)  │
 │ • Multi-Decade Temporal Scrubber (1940 - Modern Foundation Models)         │
 │ • Cross-Domain Bridge Finder & Intellectual Pathfinder Visualizer          │
 │ • Real-Time Agent Activity Stream (SSE Event Feed)                          │
 └──────────────────────┬───────────────────────────────▲──────────────────────┘
                        │ HTTP / REST / SSE             │
 ┌──────────────────────▼───────────────────────────────┴──────────────────────┐
 │                         FASTAPI APPLICATION SERVER                          │
 │                           (Python 3.12 + AsyncIO)                           │
 ├─────────────────────────────────────────────────────────────────────────────┤
 │ REST & Streaming Endpoints:                                                 │
 │  /api/papers     /api/concepts      /api/graph        /api/timeline         │
 │  /api/search     /api/connections   /api/pathfinder   /api/notes            │
 │  /api/profile    /api/agents        /api/mcp          /api/contradictions   │
 ├─────────────────────────────────────────────────────────────────────────────┤
 │ Core Subsystems & Engines:                                                  │
 │                                                                             │
 │ ┌───────────────────┐ ┌───────────────────┐ ┌─────────────────────────────┐ │
 │ │ INGESTION ENGINE  │ │  AGENT REASONING  │ │  HIDDEN CONNECTION ENGINE   │ │
 │ │ • ArXiv Provider  │ │ • ResearchPlanner │ │ • Shared Math Foundations   │ │
 │ │ • OpenAlex        │ │ • PaperResearcher │ │ • Mechanistic Transfer      │ │
 │ │ • SemanticScholar │ │ • ConceptAnalyst  │ │ • Terminology Drift         │ │
 │ │ • Local PDF Extr. │ │ • Verifier Agent  │ │ • Epistemic Confidence      │ │
 │ └───────────────────┘ └───────────────────┘ └─────────────────────────────┘ │
 │ ┌───────────────────┐ ┌───────────────────┐ ┌─────────────────────────────┐ │
 │ │ GRAPH ENGINE      │ │ MCP SERVER        │ │ HYBRID RETRIEVER            │ │
 │ │ • Dual Provider:  │ │ • Standard MCP    │ │ • Dense Vector Similarity   │ │
 │ │   Neo4j (Bolt) or │ │   JSON-RPC & SSE  │ │ • Lexical BM25 Search       │ │
 │ │   Embedded Engine │ │ • 13 Tool Specs   │ │ • Graph Neighborhood Exp.   │ │
 │ └───────────────────┘ └───────────────────┘ └─────────────────────────────┘ │
 └──────────────────────┬───────────────────────────────▲──────────────────────┘
                        │                               │
 ┌──────────────────────▼───────────────────────────────┴──────────────────────┐
 │                               STORAGE LAYER                                 │
 ├─────────────────────────────────────────────────────────────────────────────┤
 │ • Relational / Profile Store: PostgreSQL (SQLAlchemy async) / SQLite Local  │
 │ • Knowledge Graph Store: Neo4j Bolt / Embedded High-Perf In-Memory + SQLite │
 │ • Document Artifacts: Local Storage / S3-compatible Object Storage          │
 │ • Vector Store: Local cosine index / pgvector                               │
 └─────────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Technology Decisions & Rationale

| Layer | Chosen Technology | Rationale |
| :--- | :--- | :--- |
| **Backend Framework** | **Python 3.12 + FastAPI + Pydantic v2** | High-performance asynchronous execution, native typing, seamless integration with AI/ML libraries, and first-class streaming SSE support. |
| **Relational Database** | **PostgreSQL (production) / SQLite (zero-config local)** | Robust relational integrity for user profiles, research sessions, notes, hypotheses, and agent audit trails. |
| **Graph Database Layer** | **Dual Engine: Neo4j (Bolt) + Embedded Graph Engine** | Production-ready with Neo4j; out-of-the-box local developer ergonomics without requiring Docker or external services via our embedded graph engine using NetworkX graph analytics and SQLite node/edge persistence. |
| **Vector & Retrieval** | **Hybrid Vector + Lexical + Graph Expansion** | Keyword search misses conceptual synonyms; pure vector search hallucinates weak semantic links. Hybrid retrieval grounds results in direct citation and conceptual lineage. |
| **Frontend Framework** | **React 18 + Vite + TypeScript + Tailwind CSS** | Ultra-responsive, deterministic compilation on Windows, sub-second HMR, modular component architecture. |
| **Graph Visualization** | **react-force-graph-2d (canvas force layout)** | Handles thousands of interactive nodes with custom node painting, per-status edge colours and dashes, and neighbourhood highlighting. |
| **Markdown & Notes** | **Custom Obsidian-compatible Markdown Engine** | Supports bidirectional `[[wikilinks]]`, mathematical LaTeX expressions, and distinct epistemic badges. |
| **Agent Protocol** | **Model Context Protocol (MCP)** | Open-standard JSON-RPC protocol allowing external LLMs and IDEs (Cursor, Claude, Antigravity) to query Horus tools. |

---

## 3. Epistemic Provenance Model

Every node and edge maintains an epistemic status:

1. **DIRECT / VERIFIED (Confidence: 0.90 - 1.00)**: Explicitly asserted in primary literature, peer-reviewed citations, or direct mathematical proofs.
2. **INFERRED (Confidence: 0.65 - 0.89)**: Statistically or logically derived from shared mathematical formulations, citation network motifs, or method transfer across fields.
3. **HYPOTHESIS (Confidence: 0.40 - 0.64)**: Proposed by the AI agent based on structural analogies, common optimization objectives, or parallel discoveries.
4. **SPECULATION (Confidence: < 0.40)**: Weak exploratory connections flagged for human verification.

---

## 4. Repository Structure

```
horus-library/
├── apps/
│   ├── api/                     # Python FastAPI Backend
│   │   ├── src/
│   │   │   ├── api/             # FastAPI Route Handlers
│   │   │   │   ├── agent_routes.py
│   │   │   │   ├── concept_routes.py
│   │   │   │   ├── connection_routes.py
│   │   │   │   ├── graph_routes.py
│   │   │   │   ├── mcp_routes.py
│   │   │   │   ├── note_routes.py
│   │   │   │   ├── paper_routes.py
│   │   │   │   ├── pathfinder_routes.py
│   │   │   │   ├── profile_routes.py
│   │   │   │   ├── search_routes.py
│   │   │   │   └── timeline_routes.py
│   │   │   ├── core/            # Configuration & Settings
│   │   │   │   ├── config.py
│   │   │   │   ├── events.py
│   │   │   │   └── security.py
│   │   │   ├── db/              # SQLAlchemy Async Models & Sessions
│   │   │   │   ├── database.py
│   │   │   │   └── models.py
│   │   │   ├── ontology/        # Pydantic Ontology & Validation
│   │   │   │   ├── nodes.py
│   │   │   │   ├── edges.py
│   │   │   │   └── epistemic.py
│   │   │   ├── graph/           # Graph Abstraction & Analytics
│   │   │   │   ├── base.py
│   │   │   │   ├── embedded_engine.py
│   │   │   │   ├── neo4j_engine.py
│   │   │   │   └── analytics.py
│   │   │   ├── ingestion/       # Paper Ingestion Pipeline
│   │   │   │   ├── base.py
│   │   │   │   ├── arxiv_provider.py
│   │   │   │   ├── openalex_provider.py
│   │   │   │   ├── pdf_extractor.py
│   │   │   │   └── deduplicator.py
│   │   │   ├── vector/          # Embeddings & Hybrid Search
│   │   │   │   ├── embeddings.py
│   │   │   │   └── retriever.py
│   │   │   ├── agents/          # Agent State Machines & Tools
│   │   │   │   ├── orchestrator.py
│   │   │   │   ├── discovery_engine.py
│   │   │   │   ├── contradiction_engine.py
│   │   │   │   └── pathfinder.py
│   │   │   ├── mcp/             # MCP Server & Tool Registry
│   │   │   │   ├── server.py
│   │   │   │   └── tools.py
│   │   │   ├── seed/            # Historical Multi-Disciplinary Seed Data
│   │   │   │   └── historical_seed.py
│   │   │   └── main.py          # Application Factory
│   │   ├── tests/
│   │   │   ├── test_ontology.py
│   │   │   ├── test_graph_engine.py
│   │   │   ├── test_discovery.py
│   │   │   ├── test_pathfinder.py
│   │   │   └── test_api.py
│   │   └── requirements.txt
│   └── web/                     # React + TypeScript Frontend
│       ├── src/
│       │   ├── components/
│       │   │   ├── command/     # Command Palette (Ctrl+K)
│       │   │   ├── graph/       # Force-graph Knowledge Graph Viewer
│       │   │   ├── inspector/   # Node / Edge Intelligence Panel
│       │   │   ├── layout/      # 3-Pane Research Workstation Shell
│       │   │   ├── notes/       # Obsidian-style Note Editor & Backlinks
│       │   │   ├── pathfinder/  # Intellectual Path Visualizer
│       │   │   ├── timeline/    # Temporal Timeline & Milestones
│       │   │   └── agent/       # Real-time Agent Activity Feed
│       │   ├── hooks/
│       │   ├── lib/             # API client, Types, Layouts
│       │   ├── App.tsx
│       │   └── main.tsx
│       ├── package.json
│       └── vite.config.ts
├── docs/                        # Complete Documentation Suite
├── infrastructure/              # Docker Compose (optional deployment)
├── .env.example
└── README.md
```
