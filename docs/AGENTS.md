# AGENT ARCHITECTURE & STATE MACHINES

Horus Library employs an ensemble of specialized research agents operating under a strict state-machine workflow with rigorous verification checkpoints.

---

## 1. Agent Orchestration Philosophy

1. **No Hallucinated Edges**: An agent can never assert a connection as `VERIFIED` without primary literature quotation, citation proof, or formal mathematical equivalence.
2. **Explicit Epistemic Stratification**:
   - `DIRECT`: Explicitly established by the cited paper.
   - `INFERRED`: Derived via intermediate shared concepts or algorithms.
   - `HYPOTHESIS`: Emergent candidate connection proposing potential research synthesis.
3. **Structured Execution Trace**: Every agent execution emits a verifiable `run_id`, tool invocation trace, token cost, model metadata, and evidence ledger.

---

## 2. Specialized Research Agents

```
 ┌───────────────────────┐
 │   RESEARCH PLANNER    │
 └──────────┬────────────┘
            │ Decomposes query into conceptual & temporal sub-inquiries
            ▼
 ┌───────────────────────┐       ┌───────────────────────┐
 │    PAPER RESEARCHER   │ <---> │   CONCEPT ANALYST     │
 └──────────┬────────────┘       └───────────┬───────────┘
            │                                │
            ▼                                ▼
 ┌───────────────────────────────────────────────────────┐
 │               HIDDEN CONNECTION ENGINE                │
 │  (Shared Math, Biomimetic Analogy, Mechanistic Equiv) │
 └──────────────────────────┬────────────────────────────┘
                            │ Proposes Candidate Connections
                            ▼
 ┌───────────────────────────────────────────────────────┐
 │                   EVIDENCE VERIFIER                   │
 │ (Extracts citations, checks chronological consistency)│
 └──────────────────────────┬────────────────────────────┘
                            │ Verified / Hypothesized
                            ▼
 ┌───────────────────────────────────────────────────────┐
 │             GRAPH CURATOR & NOTE WRITER               │
 │    (Commits nodes, links, and Obsidian research notes)│
 └───────────────────────────────────────────────────────┘
```

### Agent Roles

1. **ResearchPlanner**: Formulates structured investigation plans across time periods and domains.
2. **PaperResearcher**: Queries open research APIs (arXiv, OpenAlex, Semantic Scholar) and retrieves PDFs.
3. **ConceptAnalyst**: Extracts algorithms, equations, mathematical concepts, and claims from full text.
4. **ConnectionDiscoveryAgent**: Compares representation vectors, mathematical formulations, and structural motifs to discover cross-disciplinary links.
5. **EvidenceVerifier**: Guards against hallucinations by checking source documents, date ordering, and quotation veracity.
6. **ContradictionEngine**: Proactively identifies competing theories, failed replications, and conceptual disputes.
7. **PathFinderAgent**: Solves multi-hop intellectual navigation from paradigm $A$ to paradigm $B$.
8. **NoteWriter**: Generates structured, publishable Markdown research syntheses with backlinks.
