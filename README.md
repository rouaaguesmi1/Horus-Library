<p align="center"><img src="apps/web/public/horus-eye.svg" width="96" alt="Eye of Horus"></p>

# Horus Library
### *The Eye That Remembers*

> In Egyptian myth, the Eye of Horus was torn apart and made whole again by Thoth, god of writing and wisdom.
> Horus Library does the same for the history of ideas: it gathers the scattered fragments (papers, equations, people, schools of thought) and restores the lineage that connects them.

Horus Library is an open-source research knowledge graph that uncovers the living intellectual lineage connecting mathematics, logic, cybernetics, computer science, neuroscience, cognitive science, and artificial intelligence.

---

## 🌟 Key Capabilities

### 1. Interactive Knowledge Graph (react-force-graph, canvas)
- **Force-directed canvas rendering**: loads the most central entities (1,500 by default) with every relationship between them; selecting a node highlights its neighbourhood.
- **Epistemic Stratification**: Visually distinguishes established science from emergent speculation:
  - 🟢 **VERIFIED** (0.90–1.00): Primary literature proofs, explicit citations, verified experiments.
  - 🔵 **INFERRED** (0.65–0.89): Deduced via shared mathematical mechanics or method transfer.
  - 🟡 **HYPOTHESIS** (0.40–0.64): Proposed by the AI agent via analogical or structural isomorphism.
  - 🔴 **SPECULATION** (< 0.40): Flagged exploratory connections, including links you rejected.
  - 🟣 **USER_DEFINED**: Custom researcher annotations.
- **Filters**: domain and name search filter entities; epistemic status and minimum confidence filter relationships. Hypotheses are dashed.

### 2. Thoth, the Research Agent (State Machine & SSE)
- Multi-phase cognitive loop:  
  `PLAN` $\to$ `SEARCH` $\to$ `RETRIEVE` $\to$ `ANALYZE` $\to$ `GRAPH QUERY` $\to$ `CROSS-DOMAIN SEARCH` $\to$ `GENERATE CANDIDATE CONNECTIONS` $\to$ `VERIFY` $\to$ `SCORE CONFIDENCE` $\to$ `STORE` $\to$ `EXPLAIN`.
- Fetches literature from OpenAlex when the graph has little on the question.
- Never promotes speculation to fact: links it proposes are stored as INFERRED or HYPOTHESIS, with provenance, until you accept or reject them.
- Writes its findings to a research note. With an LLM configured (OpenRouter or Ollama) the explanation is written by the model; otherwise a deterministic summary of the documented lineage is produced, so the agent works offline.
- Live Server-Sent Events (SSE) stream of every stage.

### The look: Ra's blessing
- An opening sequence where Ra rises over the horizon and the Eye of Horus draws itself.
- A living sky behind the workspace: Ra's sun disk with turning rays, stars, rising gold dust and drifting hieroglyphs, plus a temple frieze under the navigation bar.
- Graph entities are drawn as hieroglyphs by type (𓏛 paper, 𓀀 person, 𓂀 concept, 𓍢 mathematics, 𓊽 algorithm, 𓇳 field, 𓆣 biology, 𓅝 cognition, 𓆄 philosophy), and the selected entity wears a turning crown of sun rays.
- All motion is disabled automatically for users who prefer reduced motion.

### 3. Research Pathfinder (Multi-Hop Lineage Navigation)
- Solves intellectual trajectories between arbitrary paradigms:
  - *Example*: `Cybernetics` (1948) $\to$ `Dynamic Programming / Bellman Equation` (1957) $\to$ `Reinforcement Learning` (1980) $\to$ `Autonomous AI Agents` (2023).
- Explains each hop from the recorded relationship and flags paths that depend on unverified links. When no documented path exists it says so, and offers a clearly labelled bridge hypothesis instead of inventing a lineage.

### 4. Cross-Domain Bridge Finder
- Identifies connector papers, mathematical analogies, and shared concepts bridging two academic disciplines (e.g. *Cognitive Science* $\leftrightarrow$ *Deep Learning*, *Statistical Physics* $\leftrightarrow$ *Generative Models*).

### 5. Contradiction & Debate Engine
- Surfaces scientific disputes, critiques, empirical conflicts, and competing paradigms:
  - Minsky & Papert's (1969) XOR critique of single-layer Perceptrons.
  - Paul Werbos (1974) and Rumelhart-Hinton-Williams (1986) overcoming the XOR barrier via Backpropagation.
  - Predictive coding vs feedforward visual processing.

### 6. Obsidian-Style Research Notes Workspace
- Human-editable Markdown notebook.
- `[[Wikilinks]]` (with `[[Target|alias]]`) resolve to graph entities; each saved note becomes a Note node linked to what it mentions, and unmatched links are flagged.
- Backlinks panel, search, and separation of your notes from AI-generated ones.

### 7. 3-Pane Document / Graph / Inspector IDE Split View
- **Left Pane**: Reader with the abstract, bibliographic record, source links, equations extracted from uploaded PDFs, and the entity's recorded relationships; exports to Markdown.
- **Center Pane**: Interactive Knowledge Graph with neighborhood expansion.
- **Right Pane**: Intelligence Panel showing node provenance, "Why is this related?" edge cards, and human-in-the-loop controls.
- Text selection triggers contextual actions: *Investigate* and *Math lineage*.

### 8. Temporal Research Scrubber (1940 – 2026)
- Filter discoveries by historical period (Cybernetics & Foundations, Early AI & Symbolic Reasoning, Connectionist Renaissance, Deep Learning Explosion, Transformer & Foundation Model Era) or scrub decade-by-decade.

### 9. Literature Harvester
- Add a single paper by arXiv ID, DOI, URL or title, or upload a PDF.
- Harvest a topic in any field from OpenAlex, arXiv, Semantic Scholar and PubMed (with authors, concepts and references), refined by year, citations, open access, author, subject and kind of work; crawl a paper's citations; or run a continuous background harvest over a topic list you edit.

### 10. Model Context Protocol (MCP) Integration
- Streamable HTTP endpoint at `/api/mcp` (plus plain JSON-RPC at `/api/mcp/rpc`) and a stdio bridge (`apps/api/mcp_stdio.py`) for Claude Desktop, Claude Code and Cursor.
- 13 tools, including `paper_search`, `paper_ingest`, `find_intellectual_path`, `find_cross_domain_bridges`, `discover_hidden_connections`, `contradiction_search`, `note_create` and `run_investigation`. See [docs/MCP.md](docs/MCP.md).

---

## 🏗️ Architecture & Technologies

| Layer | Technology |
| :--- | :--- |
| **Backend** | Python 3.12, FastAPI, Pydantic v2, SQLAlchemy async, NetworkX, Uvicorn |
| **Database** | Embedded graph engine (NetworkX, saved atomically to JSON) or Neo4j (falls back to embedded if unreachable); SQLite for notes, runs and profile |
| **Frontend** | React 18, Vite, TypeScript, Tailwind CSS, react-force-graph-2d, Lucide Icons |
| **LLM (optional)** | OpenRouter or a local Ollama model for the agent's written synthesis |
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

The script creates `.venv` and runs `npm install` on first use, waits for the API, then starts the frontend. Stopping the frontend (Ctrl+C) also stops the API.

Configuration is optional: copy `.env.example` to `.env` to enable an LLM, Semantic Scholar or NCBI (PubMed) keys, Neo4j, or the continuous harvester.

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
| `Ctrl+K` / `Cmd+K` | Open the command palette |
| `G` | Switch to Knowledge Graph Mode |
| `T` | Switch to Temporal Timeline Mode |
| `N` | Switch to Research Notes Workspace |
| `P` | Switch to Research Pathfinder |
| `B` | Switch to Cross-Domain Bridges |
| `R` | Launch an agent investigation on the selected node |
| `Escape` | Dismiss modals / the selected relationship |

Single-letter shortcuts are ignored while typing in a field.

---

## 🧪 Running Tests

The suite covers the ontology, the embedded graph engine (persistence, ID collisions, deletes), seeded lineage paths, discovery, notes and wikilinks, connection feedback, and the MCP protocol. It runs against temporary storage and never touches your graph or database:

```powershell
.\.venv\Scripts\python -m pytest
```

---

## 📜 Documentation

- [`ARCHITECTURE.md`](docs/ARCHITECTURE.md): Comprehensive system blueprint.
- [`GRAPH_SCHEMA.md`](docs/GRAPH_SCHEMA.md): Complete ontology (38+ node types, 35+ edge types, epistemic statuses).
- [`MCP.md`](docs/MCP.md): Model Context Protocol tools catalog and RPC specification.
- [`AGENTS.md`](docs/AGENTS.md): Agent state machines, discovery loops, and provenance checks.
- [`API.md`](docs/API.md): REST and SSE streaming API reference.
