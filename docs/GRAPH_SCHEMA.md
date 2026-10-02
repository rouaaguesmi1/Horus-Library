# GRAPH SCHEMA & ONTOLOGY SPECIFICATION

Horus Library models the entirety of scientific knowledge as a typed, directed, attributed, temporal multigraph.

---

## 1. Node Types (Ontology)

All nodes share a common base schema:
- `id`: Unique identifier (string, e.g. `paper:vaswani-2017`, `concept:attention`, `author:turing-alan`)
- `type`: Node category from the ontology
- `name`: Canonical human-readable label
- `description`: Formal summary or definition
- `temporal_anchor`: Year or ISO date of origin
- `domain`: Primary field (e.g. `Machine Learning`, `Cognitive Science`, `Mathematics`)
- `subfields`: Secondary research areas
- `epistemic_status`: `VERIFIED` | `INFERRED` | `HYPOTHESIS` | `USER_DEFINED`
- `metadata`: Flexible dictionary for domain-specific attributes (equations, arXiv ID, DOI, metrics)

### Canonical Node Categories

#### 1. Literature & Artifacts
- **Paper**: Published scientific paper or pre-print (arXiv ID, DOI, citations, abstract, sections).
- **Book**: Monograph or textbook (e.g. *Cybernetics* by Wiener, *Perceptrons* by Minsky & Papert).
- **Software**: Code implementations, frameworks, libraries (PyTorch, TensorFlow, Autograd).
- **Patent**: Registered historical or technological patents.
- **Dataset**: Empirical corpora (ImageNet, MNIST, Penn Treebank).
- **Benchmark**: Standardized evaluation tasks (GLUE, SuperGLUE, MMLU).

#### 2. People & Organizations
- **Author**: Researcher, scientist, or engineer.
- **Institution**: University, lab, or institute (Bell Labs, Dartmouth, DeepMind, MILA).
- **Organization**: Consortia or non-academic bodies (IEEE, ACM, DARPA).
- **SchoolOfThought**: Paradigmatic movements (Connectionism, Symbolic AI, Cybernetics, Behaviorism).
- **ResearchProgram**: Coordinated historical research agendas (Fifth Generation Computer Systems, Cyc).

#### 3. Conceptual & Epistemic
- **Concept**: Core theoretical entity or paradigm (e.g., Attention, Latent Space, Feedback).
- **MathematicalConcept**: Rigorous math structures (Lie Group, Hilbert Space, Markov Chain, Gradient).
- **Theorem**: Formally proved statements (Universal Approximation Theorem, No Free Lunch).
- **Equation**: Symbolic equations ($J(\theta) = \mathbb{E}[\log p(x)]$, Bellman Equation).
- **Algorithm**: Step-by-step computational procedure (Backpropagation, Q-Learning, Adam).
- **Model**: Specific instantiated ML model (GPT-4, BERT, AlexNet).
- **Architecture**: Structural neural topology (Transformer, LSTM, ResNet, U-Net).
- **Method**: Experimental or scientific technique (Dropout, Monte Carlo Simulation).
- **Problem**: Open scientific challenge (Credit Assignment Problem, Alignment, Vanishing Gradients).
- **Claim**: Explicit factual assertion made in literature.
- **Hypothesis**: Proposed candidate theory or relationship awaiting empirical falsification.

#### 4. Disciplinary & Biological
- **Field**: Macro academic discipline (Computer Science, Mathematics, Psychology).
- **Subfield**: Micro discipline (Deep Learning, Information Theory, Dynamical Systems).
- **CognitiveConcept**: Psychological / cognitive faculty (Working Memory, Predictive Coding, Selective Attention).
- **BiologicalConcept**: Physiological or neurological phenomenon (Synaptic Plasticity, Action Potential, Cortical Columns).
- **PhilosophicalConcept**: Epistemological or ontological idea (Physical Symbol System, Chinese Room, Intentionality).

#### 5. User & Agent Objects
- **Note**: Human-written or AI-curated Markdown synthesis.
- **Question**: Open scientific research inquiry.
- **AgentDiscovery**: Automatically flagged structural motif or candidate bridge.
- **HistoricalPeriod**: Bounded era (e.g. "First AI Winter 1974-1980", "Connectionist Renaissance 1986-1995").

---

## 2. Relationship Types (Edges)

Edges are directed, typed, and enriched with epistemic provenance.

Base Edge Schema:
- `id`: String identifier (`source_id->relation->target_id`)
- `source`: Source node ID
- `target`: Target node ID
- `relation`: Enumerated relationship type
- `epistemic_status`: `DIRECT` | `INFERRED` | `HYPOTHESIS`
- `confidence`: Floating point value between 0.0 and 1.0
- `evidence`: Excerpted quotations, mathematical proofs, or citation indices
- `reasoning`: Natural language explanation for why this edge exists
- `temporal_validity`: Valid date or year when this relation was established
- `discovered_by`: Agent name or `human_verified`

### Core Edge Taxonomy

| Relationship Type | Source $\to$ Target Semantics | Epistemic Meaning |
| :--- | :--- | :--- |
| `CITES` | Paper $\to$ Paper | Explicit bibliographic citation. |
| `EXTENDS` | Paper/Model $\to$ Paper/Model | Expands prior work with new capability or formalization. |
| `BUILDS_ON` | Concept/Algorithm $\to$ Concept/Algorithm | Conceptual or theoretical foundation. |
| `INSPIRED_BY` | Architecture $\to$ BiologicalConcept | Biomimetic or cognitive inspiration. |
| `REIMPLEMENTS` | Software $\to$ Algorithm | Computational execution of mathematical algorithm. |
| `CRITIQUES` | Paper $\to$ Paper/Concept | Critical argument or counter-example. |
| `CONTRADICTS` | Claim $\to$ Claim | Direct empirical or logical conflict. |
| `SUPPORTS` | Result $\to$ Claim/Hypothesis | Empirical verification or evidentiary proof. |
| `INTRODUCES` | Paper $\to$ Concept/Algorithm | First historical presentation. |
| `FORMALIZES` | Paper $\to$ MathematicalConcept | Mathematical rigor added to informal idea. |
| `GENERALIZES` | Algorithm $\to$ Algorithm | Broader abstraction containing the target. |
| `SPECIALIZES` | Method $\to$ Method | Concrete variant tailored to a specific domain. |
| `USES` | Algorithm $\to$ MathematicalConcept | Computational application of mathematics. |
| `MATHEMATICAL_BASIS` | Algorithm/Architecture $\to$ MathematicalConcept | Foundational theorem or formula underlying operation. |
| `COGNITIVE_ANALOGY` | Machine Learning $\to$ CognitiveConcept | Analogous mechanism between artificial & biological minds. |
| `BIOLOGICAL_INSPIRATION`| Neural Network $\to$ BiologicalConcept | Direct inspiration from neurobiology (e.g., McCulloch-Pitts). |
| `ALGORITHMIC_RELATION` | Algorithm $\to$ Algorithm | Structural or computational equivalence/variant. |
| `CONCEPTUAL_RELATION` | Concept $\to$ Concept | Semantic or ontological link across disciplines. |
| `TEMPORALLY_PRECEDES` | HistoricalEvent $\to$ HistoricalEvent | Temporal ordering across historical developments. |
| `INDEPENDENTLY_DEVELOPED`| Concept $\to$ Concept | Simultaneous discovery in disconnected communities. |
| `REDISCOVERS` | Paper $\to$ Earlier Work | Independent rediscovery of previously forgotten ideas. |
| `BRIDGES` | Paper/Concept $\to$ Two Disparate Fields | Acts as an intellectual bridge connecting two clusters. |
| `AUTHORED_BY` | Paper $\to$ Author | Authorship attribution. |
| `AFFILIATED_WITH` | Author $\to$ Institution | Institutional association. |
