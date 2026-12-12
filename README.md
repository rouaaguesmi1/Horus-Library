<p align="center"><img src="apps/web/public/horus-eye.svg" width="96" alt="Eye of Horus"></p>

<h1 align="center">Horus Library</h1>
<p align="center"><em>The Eye That Remembers</em></p>

<p align="center"><img src="docs/screenshots/01-cosmos.jpg" alt="The knowledge graph drawn as a night sky, with Attention Is All You Need selected and its documented relationships in the inspector" width="100%"></p>

> In Egyptian myth, the Eye of Horus was torn apart and made whole again by Thoth, god of writing and wisdom.
> Horus Library does the same for the history of ideas. It gathers scattered fragments (papers, equations, people, schools of thought) and restores the lineage that connects them.

## What it is

Horus Library is a research knowledge graph you run on your own machine. It answers questions a search engine can't:

- **Where did this idea come from?** For example, how a 1943 model of the neuron led to the Transformer.
- **What connects two fields?** For example, which papers and concepts link cognitive science to deep learning.
- **Who disagreed with whom, and how was it settled?**
- **What links might exist that nobody has written down yet?**

Every relationship records where it came from and how sure we are of it. The library never presents a guess as a fact: a connection proposed by the agent stays a hypothesis until a person accepts it.

It comes with a curated lineage of about 160 entities and 200 relationships, spanning mathematics, logic, information theory, cybernetics, neuroscience, cognitive science, machine learning and AI agents. From there you can grow it in any field by pulling papers from OpenAlex, arXiv, Semantic Scholar and PubMed.

## A tour of the chambers

The app is organised into seven chambers. Each has a keyboard shortcut and its own URL hash, so a link like `http://localhost:5173/#pathfinder` opens that chamber directly.

### I · The Graph (`G`)
The whole library drawn as a night sky. Each entity is a star marked with a glyph for its type: paper, person, concept, equation, algorithm, field and so on. Its colour shows its domain.

- **Filter** by domain, relationship type or minimum certainty.
- **Select** a star to light up its neighbourhood. The inspector on the right opens three tabs:
  - **Chronicle:** the abstract, bibliographic record and documented relationships.
  - **Dialectics:** debates and critiques.
  - **Candidates:** links Thoth has proposed, which you can accept or reject.

### II · The Timeline (`T`)
The history of ideas from 1940 to today, laid out along a river of years.

- Jump between eras, from *Cybernetics & Foundations* to the *Transformer & Foundation Model Era*, or go straight to a decade.
- Select an entry and arcs show what it is connected to across time.

<p align="center"><img src="docs/screenshots/02-timeline.jpg" alt="The timeline from 1940 to 1970, with Cybernetics selected and arcs to related work" width="100%"></p>

### III · The Pathfinder (`P`)
Pick any two entities and the Pathfinder traces the documented lineage between them, hop by hop. Each step is labelled with the relationship, its status, its confidence and the reason it was recorded. If there is no documented path, it says so instead of inventing one.

<p align="center"><img src="docs/screenshots/03-pathfinder.jpg" alt="A five-hop lineage from McCulloch and Pitts (1943) through Cybernetics, LLM agents, in-context learning and the Transformer architecture to Attention Is All You Need (2017)" width="100%"></p>

### IV · The Bridges (`B`)
Choose two disciplines, one on each bank of the river. The chamber shows the papers, concepts and analogies that span them. A bridge's thickness reflects how strongly it is linked to both sides.

<p align="center"><img src="docs/screenshots/04-bridges.jpg" alt="Three bridges between Cognitive Science and Deep Learning: Attention Is All You Need, Selective Attention and Scaled Dot-Product Self-Attention" width="100%"></p>

### V · The Notes (`N`)
A Markdown notebook in the style of Obsidian. It has three zones:

- **Archive:** your notes, with notes written by Thoth labelled separately.
- **Manuscript:** a Write, Both or Read view of the current note.
- **References:** the note's links and its backlinks.

`[[Wikilinks]]` (and `[[Target|alias]]`) resolve to entities in the graph. Saving a note adds it to the graph, linked to everything it mentions, and flags links that match nothing.

<p align="center"><img src="docs/screenshots/05-notes.jpg" alt="The notes workspace with the archive, a note in the manuscript view, and its references" width="100%"></p>

### VI · The Reader
A reading view for the selected entity, with the graph beside it. It shows:

- the abstract, bibliographic record and source links;
- equations extracted from uploaded PDFs;
- the entity's relationships.

Select text to *Investigate* it or trace its *Math lineage*. The Reader can also export to Markdown.

<p align="center"><img src="docs/screenshots/06-reader.jpg" alt="The Reader showing a paper, with the graph and inspector beside it" width="100%"></p>

### VII · The Harvester
The way to grow the library:

- **Add one paper** by DOI, arXiv ID, PMID (`PMID: 12345`), URL or title, or upload a PDF.
- **Harvest a topic** in any field from OpenAlex, arXiv, Semantic Scholar and PubMed. Papers come with their authors, concepts and the references they cite. A live pipeline shows each paper arriving as a new star.
- **Refine** a harvest by year range, minimum citations, open access, author, subject (an OpenAlex field or topic, a PubMed MeSH heading, or an arXiv category such as `cs.LG`) and kind of work (article, review or preprint). Each source applies the filters it supports. A source that can't apply a filter is skipped, and the panel tells you why.
- **Crawl** a paper's citations.
- **Keep harvesting in the background** over a list of topics you edit.

<p align="center"><img src="docs/screenshots/09-harvester.jpg" alt="A finished harvest of predictive coding papers in Neuroscience since 2010 with at least 50 citations, with the refine panel open and the log showing ingested papers" width="100%"></p>

## Thoth, the research agent

Ask a question with the **Ask Thoth** button, `Ctrl+K`, or `R` on a selected entity. Thoth then works through a visible pipeline:

`PLAN → SEARCH → RETRIEVE → ANALYZE → GRAPH → CROSS-DOMAIN → CANDIDATES → VERIFY → SCORE → STORE → EXPLAIN`

- **Searching:** Thoth searches the library first. When the library has little on the question, it fetches literature from OpenAlex.
- **Proposing links:** any connection Thoth proposes is stored as INFERRED or HYPOTHESIS, with its provenance. It stays that way until you accept or reject it in the inspector.
- **Writing it up:** Thoth's findings go into a research note.
  - With a local [Ollama](https://ollama.com) model or OpenRouter configured, the synthesis is written by the model.
  - Without one, Thoth writes a plain summary of the documented lineage, so it also works offline.

<p align="center"><img src="docs/screenshots/08-thoth.jpg" alt="Thoth answering How did cybernetics lead to reinforcement learning?, with the pipeline stages lit and the written synthesis below" width="100%"></p>

The command palette (`Ctrl+K`) searches the library by name, meaning and graph position, and always offers to ask Thoth:

<p align="center"><img src="docs/screenshots/07-search.jpg" alt="The command palette searching for predictive coding, offering Ask Thoth above matching papers and concepts" width="70%"></p>

## How certain is a link? The five statuses

Every relationship carries a status and a confidence score. The graph, the inspector and the Pathfinder all draw each status the same way:

| Status | Drawn as | Meaning |
| :--- | :--- | :--- |
| **VERIFIED** | solid gold | Documented in primary literature: an explicit citation, proof or experiment (confidence 0.90–1.00). |
| **INFERRED** | solid violet | Deduced from shared mathematics or a transfer of method (0.65–0.89). |
| **HYPOTHESIS** | dashed amber | Proposed by Thoth from an analogy or a structural match (0.40–0.64). |
| **SPECULATION** | dotted coral | Exploratory, including links you rejected (below 0.40). |
| **USER_DEFINED** | dash-dot emerald | Added by you. |

## Where the data comes from

```
 seed lineage (curated) ─┐
 OpenAlex ───────────────┤
 arXiv ──────────────────┤                ┌─> Graph, Timeline, Pathfinder, Bridges
 Semantic Scholar ───────┼─> graph writer ┤
 PubMed (NCBI) ──────────┤  (dedupe,      ├─> Thoth (search, propose, explain)
 Crossref (DOI lookup) ──┤   provenance)  │
 your PDFs and notes ────┘                └─> MCP tools for other AI clients
```

- **The graph** lives in an embedded NetworkX store saved to `apps/api/data/graph_store.json`. You can point it at Neo4j instead; if Neo4j can't be reached, it falls back to the embedded store.
- **Everything else** (notes, agent runs and your profile) is kept in SQLite (`horus_data.db`).
- **Duplicates:** papers are de-duplicated by DOI, arXiv ID and title.

## Getting started

**You need:** Python 3.12 and Node.js 18 or later. Ollama is optional.

**Windows**

```powershell
.\start.ps1
```

The script:

1. creates `.venv` and installs the Python packages on first run;
2. runs `npm install`;
3. starts the API and waits for it to be ready;
4. starts the web app.

Pressing `Ctrl+C` stops both.

**macOS / Linux, or by hand**

```bash
python -m venv .venv
.venv/bin/pip install -r apps/api/requirements.txt          # Windows: .venv\Scripts\pip
.venv/bin/python -m uvicorn apps.api.src.main:app --port 8000

# in a second terminal
cd apps/web && npm install && npm run dev
```

Open **http://localhost:5173**. The interactive API docs are at http://127.0.0.1:8000/docs.

### Optional configuration

Copy `.env.example` to `.env` and set only what you need:

| Setting | What it turns on |
| :--- | :--- |
| `DEFAULT_LLM_PROVIDER=ollama`, `OLLAMA_MODEL=llama3.2` | Thoth writes with a local model (after `ollama pull llama3.2`). |
| `DEFAULT_LLM_PROVIDER=openrouter`, `OPENROUTER_API_KEY` | Thoth writes with a hosted model. |
| `SEMANTIC_SCHOLAR_API_KEY` | Fewer rate limits from Semantic Scholar (unauthenticated requests are often refused with 429). |
| `NCBI_API_KEY` | Higher PubMed request limits. |
| `OPENALEX_MAILTO` | Puts your requests in OpenAlex's "polite pool". This sends the address to OpenAlex. |
| `NEO4J_URI`, `NEO4J_USERNAME`, `NEO4J_PASSWORD` | Store the graph in Neo4j. |
| `HARVESTER_AUTO_START=true` | Start the continuous background harvest when the API starts. |

## Keyboard shortcuts

| Shortcut | Action |
| :--- | :--- |
| `Ctrl+K` / `Cmd+K` | Command palette: search the library or ask Thoth |
| `G` `T` `P` `B` `N` | Graph, Timeline, Pathfinder, Bridges, Notes |
| `R` | Ask Thoth to investigate the selected entity |
| `Esc` | Close a dialog or clear the selected relationship |

Single-letter shortcuts are ignored while you are typing in a field.

## Use it from other AI tools (MCP)

Horus Library is also a [Model Context Protocol](https://modelcontextprotocol.io) server. Claude Desktop, Claude Code, Cursor and other MCP clients can query and extend the library through it. It offers three ways in:

- a Streamable HTTP endpoint at `/api/mcp`;
- plain JSON-RPC at `/api/mcp/rpc`;
- a stdio bridge (`apps/api/mcp_stdio.py`).

There are 13 tools, including `paper_search`, `paper_ingest`, `find_intellectual_path`, `find_cross_domain_bridges`, `discover_hidden_connections`, `contradiction_search`, `note_create` and `run_investigation`. See [docs/MCP.md](docs/MCP.md) for setup.

## Architecture

| Layer | Technology |
| :--- | :--- |
| Backend | Python 3.12, FastAPI, Pydantic v2, SQLAlchemy (async), NetworkX, Uvicorn |
| Storage | Embedded graph saved atomically to JSON, or Neo4j; SQLite for notes, runs and profile |
| Frontend | React 18, Vite, TypeScript, Tailwind CSS, react-force-graph-2d |
| Retrieval | Hybrid search: semantic similarity, lexical matching and a PageRank boost from the graph |
| Agent | A staged state machine streamed to the browser over Server-Sent Events |
| LLM (optional) | Ollama (local) or OpenRouter |

The interface is designed to be accessible:

- it can be used fully from the keyboard;
- text contrast is checked;
- all animation (the opening sunrise, drifting stars, the flowing river) is switched off for anyone who has set their system to prefer reduced motion.

## Tests

```powershell
.\.venv\Scripts\python -m pytest
```

The tests run against temporary storage, so they never touch your library. They cover:

- the ontology and the embedded graph engine (persistence, ID collisions, deletes);
- the seeded lineage paths and discovery;
- notes and wikilinks, and feedback on proposed connections;
- the search filters of each provider;
- the MCP protocol.

## Further reading

- [ARCHITECTURE.md](docs/ARCHITECTURE.md): how the system fits together
- [GRAPH_SCHEMA.md](docs/GRAPH_SCHEMA.md): the ontology (40 node types, 37 edge types, the five statuses)
- [AGENTS.md](docs/AGENTS.md): Thoth's stages, discovery loops and provenance checks
- [API.md](docs/API.md): the REST and streaming API, including harvester filters
- [MCP.md](docs/MCP.md): the MCP tools and how to connect a client
