# Horus Library — "JARVIS for Scientific History"
### An Agentic AI Research Knowledge Graph

> **"DO NOT BUILD A PAPER DATABASE.  
> BUILD A LIVING KNOWLEDGE GRAPH THAT DISCOVERS CONNECTIONS BETWEEN IDEAS, PAPERS, PEOPLE, ALGORITHMS, MATHEMATICAL CONCEPTS, EXPERIMENTS, SCHOOLS OF THOUGHT, AND HISTORICAL DEVELOPMENTS."**

Horus Library is a production-quality, open-source-first research intelligence platform designed to uncover the living intellectual lineage connecting mathematics, logic, cybernetics, computer science, neuroscience, cognitive science, and artificial intelligence.

---

## 🌟 Key Capabilities

### 1. Interactive Knowledge Graph (Cytoscape.js)
- **High-Performance Canvas/WebGL Rendering**: Fluidly pans, zooms, and clusters thousands of scientific nodes.
- **Epistemic Stratification**: Visually distinguishes established science from emergent speculation:
  - 🟢 **VERIFIED** (0.90–1.00): Primary literature proofs, explicit citations, verified experiments.
  - 🔵 **INFERRED** (0.65–0.89): Deduced via shared mathematical mechanics or method transfer.
  - 🟡 **HYPOTHESIS** (0.40–0.64): Proposed by the AI agent via analogical or structural isomorphism.
  - 🔴 **SPECULATION** (< 0.40): Flagged exploratory connections requiring human scrutiny.
  - 🟣 **USER_DEFINED**: Custom researcher annotations.
- **Dynamic Filters**: Slice the graph by academic domain, epistemic status, temporal anchor (year), and minimum confidence.

### 2. JARVIS Autonomous Research Agent (State Machine & SSE)
- Multi-phase cognitive loop:  
  `PLAN` $\to$ `SEARCH` $\to$ `RETRIEVE` $\to$ `ANALYZE` $\to$ `GRAPH QUERY` $\to$ `CROSS-DOMAIN SEARCH` $\to$ `GENERATE CANDIDATE CONNECTIONS` $\to$ `VERIFY` $\to$ `SCORE CONFIDENCE` $\to$ `STORE` $\to$ `EXPLAIN`.
- Never silently promotes speculation to fact; commits verified relationships with full evidentiary citations and quotes.
- Live Server-Sent Events (SSE) stream terminal for complete agent observability.

### 3. Research Pathfinder (Multi-Hop Lineage Navigation)
- Solves intellectual trajectories between arbitrary paradigms:
  - *Example*: `Cybernetics` (1948) $\to$ `Dynamic Programming / Bellman Equation` (1957) $\to$ `Reinforcement Learning` (1980) $\to$ `Autonomous AI Agents` (2023).
- Provides an explicit transition explanation and mathematical rationale for each hop.

### 4. Cross-Domain Bridge Finder
- Identifies connector papers, mathematical analogies, and shared concepts bridging two academic disciplines (e.g. *Cognitive Science* $\leftrightarrow$ *Deep Learning*, *Statistical Physics* $\leftrightarrow$ *Generative Models*).

### 5. Contradiction & Debate Engine
- Surfaces scientific disputes, critiques, empirical conflicts, and competing paradigms:
  - Minsky & Papert's (1969) XOR critique of single-layer Perceptrons.
  - Paul Werbos (1974) and Rumelhart-Hinton-Williams (1986) overcoming the XOR barrier via Backpropagation.
  - Predictive coding vs feedforward visual processing.

### 6. Obsidian-Style Research Notes Workspace
- Human-editable Markdown notebook.
- Live `[[Bidirectional Wikilinks]]` that automatically link concepts and papers directly to the knowledge graph.
- Backlinks inspector and separation of human edits from AI-generated syntheses.

### 7. 3-Pane Document / Graph / Inspector IDE Split View
- **Left Pane**: Document / Paper reader with section extraction, abstract, and mathematical formulations.
- **Center Pane**: Interactive Knowledge Graph with neighborhood expansion.
- **Right Pane**: Intelligence Panel showing node provenance, "Why is this related?" edge cards, and human-in-the-loop controls.
- Text selection triggers contextual actions: *"Investigate Concept"*, *"Find Math Roots"*, *"Add to Notes"*.

### 8. Temporal Research Scrubber (1940 – 2026)
- Filter discoveries by historical period (Cybernetics & Foundations, Early AI & Symbolic Reasoning, Connectionist Renaissance, Deep Learning Explosion, Transformer & Foundation Model Era) or scrub decade-by-decade.

### 9. Model Context Protocol (MCP) Integration
- Native JSON-RPC 2.0 and SSE endpoints (`/api/mcp/rpc`) compliant with the 2024-11-05 MCP specification.
- Exposes 18 standardized research tools (`paper_search`, `graph_neighborhood`, `find_intellectual_path`, `discover_hidden_connections`, `contradiction_search`, `cross_domain_bridges`) to Claude Desktop, Antigravity, and Cursor.

---

## 🏗️ Architecture & Technologies

| Layer | Technology |
| :--- | :--- |
| **Backend** | Python 3.12, FastAPI, Pydantic v2, SQLAlchemy async, NetworkX, Uvicorn |
| **Database** | Dual engine: Embedded Graph Engine (NetworkX + SQLite) + Neo4j Bolt support; SQLite / PostgreSQL async |
| **Frontend** | React 18, Vite, TypeScript, Tailwind CSS, Cytoscape.js, Lucide Icons |
| **Search & Retrieval**| Hybrid semantic vector cosine similarity + lexical matching + graph topological PageRank boost |
| **Agent Protocol** | Model Context Protocol (MCP), Server-Sent Events (SSE) |

---

## 🚀 Quickstart (No Docker Required)

Horus runs natively on Windows, macOS, and Linux without requiring Docker.

### 1. Launch Backend & Frontend

#### Windows (PowerShell):
```powershell
.\start.ps1
```

Or manually:

```powershell
# 1. Start FastAPI Backend
.\.venv\Scripts\python -m uvicorn apps.api.src.main:app --host 127.0.0.1 --port 8000 --reload

# 2. In another terminal, start React Frontend
cd apps/web
npm run dev
```

Open **`http://localhost:5173`** in your browser.

---

## ⌨️ Global Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `Ctrl+K` / `Cmd+K` | Open JARVIS Command Palette & Natural Language Query Bar |
| `G` | Switch to Knowledge Graph Mode |
| `T` | Switch to Temporal Timeline Mode |
| `N` | Switch to Research Notes Workspace |
| `R` | Launch JARVIS Agent Investigation on Selected Node |
| `Escape` | Dismiss Modals / Inspectors |

---

## 🧪 Running Tests

The test suite covers ontology models, embedded graph operations, shortest path lineage, and API endpoints:

```powershell
.\.venv\Scripts\python -m pytest apps/api/tests -v
```

All 5 test suites pass deterministically.

---

## 📜 Documentation

- [`ARCHITECTURE.md`](docs/ARCHITECTURE.md): Comprehensive system blueprint.
- [`GRAPH_SCHEMA.md`](docs/GRAPH_SCHEMA.md): Complete ontology (38+ node types, 35+ edge types, epistemic statuses).
- [`MCP.md`](docs/MCP.md): Model Context Protocol tools catalog and RPC specification.
- [`AGENTS.md`](docs/AGENTS.md): Agent state machines, discovery loops, and provenance checks.
- [`API.md`](docs/API.md): REST and SSE streaming API reference.
