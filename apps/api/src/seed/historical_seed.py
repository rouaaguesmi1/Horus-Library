from typing import List, Tuple
from ..ontology.nodes import Node, NodeType
from ..ontology.edges import Edge, EdgeType
from ..ontology.epistemic import EpistemicStatus, ProvenanceEvidence
from ..graph.base import BaseGraphEngine

def get_historical_seed_data() -> Tuple[List[Node], List[Edge]]:
    nodes: List[Node] = [
        # --- FIELDS & SUBFIELDS ---
        Node(
            id="field:cybernetics",
            type=NodeType.FIELD,
            name="Cybernetics",
            description="The comparative study of automatic control systems and communication in living organisms and machines.",
            temporal_anchor=1948,
            domain="Cybernetics",
            subfields=["Feedback Loops", "Self-Regulation", "Homeostasis"]
        ),
        Node(
            id="field:information_theory",
            type=NodeType.FIELD,
            name="Information Theory",
            description="Mathematical study of the quantification, storage, and communication of information.",
            temporal_anchor=1948,
            domain="Information Theory",
            subfields=["Entropy", "Channel Capacity", "Coding"]
        ),
        Node(
            id="field:cognitive_science",
            type=NodeType.FIELD,
            name="Cognitive Science",
            description="Interdisciplinary scientific study of the mind and its processes (perception, memory, reasoning).",
            temporal_anchor=1956,
            domain="Cognitive Science",
            subfields=["Cognitive Psychology", "Neuroscience", "Linguistics"]
        ),
        Node(
            id="field:reinforcement_learning",
            type=NodeType.SUBFIELD,
            name="Reinforcement Learning",
            description="Area of machine learning concerned with how intelligent agents take actions in an environment to maximize cumulative reward.",
            temporal_anchor=1980,
            domain="Machine Learning",
            subfields=["Optimal Control", "Temporal Difference", "Dynamic Programming"]
        ),
        Node(
            id="field:deep_learning",
            type=NodeType.SUBFIELD,
            name="Deep Learning",
            description="Class of machine learning algorithms that use multiple layers to progressively extract higher-level features.",
            temporal_anchor=2006,
            domain="Deep Learning",
            subfields=["Representation Learning", "Neural Architectures", "Backpropagation"]
        ),

        # --- MATHEMATICAL CONCEPTS ---
        Node(
            id="math:entropy",
            type=NodeType.MATHEMATICAL_CONCEPT,
            name="Shannon Entropy",
            description="Fundamental measure of uncertainty or information content in a random variable: H(X) = -sum p(x) log p(x).",
            temporal_anchor=1948,
            domain="Mathematics",
            subfields=["Information Theory", "Probability"]
        ),
        Node(
            id="math:bellman_equation",
            type=NodeType.EQUATION,
            name="Bellman Equation",
            description="Recursive equation for dynamic programming decomposition: V(s) = max_a [ R(s,a) + gamma sum P(s'|s,a) V(s') ].",
            temporal_anchor=1957,
            domain="Mathematics",
            subfields=["Optimization", "Dynamic Programming"]
        ),
        Node(
            id="math:gradient_descent",
            type=NodeType.ALGORITHM,
            name="Gradient Descent & Chain Rule",
            description="First-order iterative optimization algorithm for finding a local minimum of a differentiable function.",
            temporal_anchor=1847,
            domain="Mathematics",
            subfields=["Calculus", "Optimization"]
        ),
        Node(
            id="math:variational_inference",
            type=NodeType.MATHEMATICAL_CONCEPT,
            name="Variational Inference & KL Divergence",
            description="Approximating intractable posterior probability distributions through optimization of an evidence lower bound (ELBO).",
            temporal_anchor=1993,
            domain="Mathematics",
            subfields=["Bayesian Statistics", "Statistical Physics"]
        ),
        Node(
            id="math:markov_decision_process",
            type=NodeType.MATHEMATICAL_CONCEPT,
            name="Markov Decision Process (MDP)",
            description="Mathematical framework for modeling decision making where outcomes are partly random and partly under control.",
            temporal_anchor=1957,
            domain="Mathematics",
            subfields=["Stochastic Processes", "Decision Theory"]
        ),

        # --- COGNITIVE & BIOLOGICAL CONCEPTS ---
        Node(
            id="cog:selective_attention",
            type=NodeType.COGNITIVE_CONCEPT,
            name="Selective Attention",
            description="Cognitive capacity to selectively concentrate on a discrete aspect of information while ignoring extraneous sensory stimuli.",
            temporal_anchor=1953,
            domain="Cognitive Science",
            subfields=["Perception", "Working Memory"]
        ),
        Node(
            id="cog:predictive_processing",
            type=NodeType.COGNITIVE_CONCEPT,
            name="Predictive Processing & Active Inference",
            description="Neuroscientific theory that the brain is a hierarchical prediction machine constantly minimizing sensory prediction error.",
            temporal_anchor=1999,
            domain="Neuroscience",
            subfields=["Theoretical Neurobiology", "Bayesian Brain"]
        ),
        Node(
            id="bio:synaptic_plasticity",
            type=NodeType.BIOLOGICAL_CONCEPT,
            name="Hebbian Plasticity ('Fire Together, Wire Together')",
            description="Biological adaptation wherein repeated stimulation of a postsynaptic neuron by a presynaptic neuron strengthens synaptic efficacy.",
            temporal_anchor=1949,
            domain="Neuroscience",
            subfields=["Neurophysiology", "Learning"]
        ),

        # --- ALGORITHMS & ARCHITECTURES ---
        Node(
            id="algo:perceptron",
            type=NodeType.ALGORITHM,
            name="Rosenblatt Perceptron",
            description="Linear binary classifier algorithm modeling synaptic weights and threshold activation.",
            temporal_anchor=1957,
            domain="Machine Learning",
            subfields=["Supervised Learning", "Linear Models"]
        ),
        Node(
            id="algo:backpropagation",
            type=NodeType.ALGORITHM,
            name="Backpropagation (Reverse-Mode Automatic Differentiation)",
            description="Algorithm for computing the gradient of an objective function with respect to weights using the calculus chain rule.",
            temporal_anchor=1974,
            domain="Deep Learning",
            subfields=["Optimization", "Neural Networks"]
        ),
        Node(
            id="algo:q_learning",
            type=NodeType.ALGORITHM,
            name="Q-Learning",
            description="Model-free, off-policy temporal difference reinforcement learning algorithm.",
            temporal_anchor=1989,
            domain="Reinforcement Learning",
            subfields=["Temporal Difference", "Dynamic Programming"]
        ),
        Node(
            id="arch:lstm",
            type=NodeType.ARCHITECTURE,
            name="Long Short-Term Memory (LSTM)",
            description="Recurrent neural network architecture equipped with input, forget, and output gates to solve the vanishing gradient problem.",
            temporal_anchor=1997,
            domain="Deep Learning",
            subfields=["Sequence Modeling", "Recurrent Networks"]
        ),
        Node(
            id="arch:transformer",
            type=NodeType.ARCHITECTURE,
            name="Transformer Architecture",
            description="Neural network topology relying entirely on multi-head self-attention mechanisms, eschewing recurrence and convolutions.",
            temporal_anchor=2017,
            domain="Deep Learning",
            subfields=["Attention", "Foundation Models", "NLP"]
        ),
        Node(
            id="algo:self_attention",
            type=NodeType.ALGORITHM,
            name="Scaled Dot-Product Self-Attention",
            description="Attention mechanism mapping queries, keys, and values: Attention(Q, K, V) = softmax(Q K^T / sqrt(d_k)) V.",
            temporal_anchor=2017,
            domain="Deep Learning",
            subfields=["Attention Mechanism", "Matrix Operations"]
        ),
        Node(
            id="model:diffusion",
            type=NodeType.MODEL,
            name="Denoising Diffusion Probabilistic Models (DDPM)",
            description="Generative model that reverses a discrete parameter Markov chain adding Gaussian noise to empirical data distributions.",
            temporal_anchor=2015,
            domain="Deep Learning",
            subfields=["Generative Modeling", "Non-equilibrium Thermodynamics"]
        ),
        Node(
            id="concept:in_context_learning",
            type=NodeType.CONCEPT,
            name="In-Context Learning & Few-Shot Prompting",
            description="Emergent capability of large autoregressive language models to solve unseen tasks conditioned purely on text prompts without weight updates.",
            temporal_anchor=2020,
            domain="Deep Learning",
            subfields=["LLMs", "Emergent Abilities"]
        ),
        Node(
            id="concept:ai_agent",
            type=NodeType.CONCEPT,
            name="Autonomous LLM Reasoning Agents",
            description="Systems coupling foundation models with environmental tools, working memory, planning loops, and self-reflection.",
            temporal_anchor=2023,
            domain="AI Agents",
            subfields=["ReAct", "Tool Use", "Cybernetics 2.0"]
        ),

        # --- SEMINAL HISTORICAL PAPERS ---
        Node(
            id="paper:mcculloch_pitts_1943",
            type=NodeType.PAPER,
            name="A Logical Calculus of the Ideas Immanent in Nervous Activity",
            description="First mathematical model of artificial neural networks, formalizing neurons as binary propositional logic threshold devices.",
            temporal_anchor=1943,
            domain="Computer Science",
            subfields=["Neural Networks", "Formal Logic"],
            metadata={"authors": ["Warren McCulloch", "Walter Pitts"], "venue": "Bulletin of Mathematical Biophysics"}
        ),
        Node(
            id="paper:shannon_1948",
            type=NodeType.PAPER,
            name="A Mathematical Theory of Communication",
            description="Foundational treatise founding information theory, defining entropy, channel capacity, and bit transmission.",
            temporal_anchor=1948,
            domain="Information Theory",
            subfields=["Information Theory", "Probability"],
            metadata={"authors": ["Claude Shannon"], "venue": "Bell System Technical Journal"}
        ),
        Node(
            id="paper:turing_1950",
            type=NodeType.PAPER,
            name="Computing Machinery and Intelligence",
            description="Proposes the imitation game (Turing Test) and examines machine learning, symbolic reasoning, and intelligence.",
            temporal_anchor=1950,
            domain="Computer Science",
            subfields=["AI", "Philosophy of Mind"],
            metadata={"authors": ["Alan Turing"], "venue": "Mind"}
        ),
        Node(
            id="paper:minsky_papert_1969",
            type=NodeType.BOOK,
            name="Perceptrons: An Introduction to Computational Geometry",
            description="Famous mathematical critique demonstrating single-layer perceptrons cannot compute non-linear functions such as XOR, triggering the First AI Winter.",
            temporal_anchor=1969,
            domain="Computer Science",
            subfields=["Neural Networks", "Computational Geometry"],
            metadata={"authors": ["Marvin Minsky", "Seymour Papert"], "venue": "MIT Press"}
        ),
        Node(
            id="paper:werbos_1974",
            type=NodeType.PAPER,
            name="Beyond Regression: New Tools for Prediction and Analysis in the Behavioral Sciences",
            description="Harvard PhD dissertation formulating the backpropagation algorithm for general systems and multilayer neural networks.",
            temporal_anchor=1974,
            domain="Deep Learning",
            subfields=["Optimization", "Behavioral Sciences"],
            metadata={"authors": ["Paul Werbos"], "venue": "Harvard University"}
        ),
        Node(
            id="paper:rumelhart_hinton_1986",
            type=NodeType.PAPER,
            name="Learning representations by back-propagating errors",
            description="Seminal Nature paper demonstrating that backpropagation enables multi-layer networks to learn internal representations, overcoming the Minsky-Papert XOR barrier.",
            temporal_anchor=1986,
            domain="Deep Learning",
            subfields=["Neural Networks", "Representation Learning"],
            metadata={"authors": ["David Rumelhart", "Geoffrey Hinton", "Ronald Williams"], "venue": "Nature"}
        ),
        Node(
            id="paper:sutton_1988",
            type=NodeType.PAPER,
            name="Learning to predict by the methods of temporal differences",
            description="Formalizes Temporal Difference (TD) learning, integrating dynamic programming and behavioral animal conditioning.",
            temporal_anchor=1988,
            domain="Reinforcement Learning",
            subfields=["Temporal Difference", "Dynamic Programming"],
            metadata={"authors": ["Richard S. Sutton"], "venue": "Machine Learning"}
        ),
        Node(
            id="paper:bahdanau_2014",
            type=NodeType.PAPER,
            name="Neural Machine Translation by Jointly Learning to Align and Translate",
            description="Introduces the soft attention mechanism in sequence-to-sequence neural networks, freeing encoder bottlenecks.",
            temporal_anchor=2014,
            domain="Deep Learning",
            subfields=["Attention", "Machine Translation"],
            metadata={"authors": ["Dzmitry Bahdanau", "Kyunghyun Cho", "Yoshua Bengio"], "arxiv_id": "1409.0473"}
        ),
        Node(
            id="paper:vaswani_2017",
            type=NodeType.PAPER,
            name="Attention Is All You Need",
            description="Introduces the Transformer architecture based entirely on multi-head self-attention without recurrence or convolutions.",
            temporal_anchor=2017,
            domain="Deep Learning",
            subfields=["Transformers", "Attention", "NLP"],
            metadata={"authors": ["Ashish Vaswani", "Noam Shazeer", "Niki Parmar", "Jakob Uszkoreit", "Llion Jones", "Aidan N. Gomez", "Lukasz Kaiser", "Illia Polosukhin"], "arxiv_id": "1706.03762"}
        ),
        Node(
            id="paper:sohl_dickstein_2015",
            type=NodeType.PAPER,
            name="Deep Unsupervised Learning using Nonequilibrium Thermodynamics",
            description="Originates diffusion probabilistic models by borrowing formal equations from non-equilibrium statistical physics to reverse entropy dissipation.",
            temporal_anchor=2015,
            domain="Deep Learning",
            subfields=["Diffusion", "Generative Models", "Statistical Physics"],
            metadata={"authors": ["Jascha Sohl-Dickstein", "Eric A. Weiss", "Niru Maheswaranathan", "Surya Ganguli"], "arxiv_id": "1503.03585"}
        ),
        Node(
            id="paper:friston_2006",
            type=NodeType.PAPER,
            name="A Free Energy Principle for the Brain",
            description="Unifies perception, action, and learning under variational free energy minimization using statistical physics and predictive coding.",
            temporal_anchor=2006,
            domain="Neuroscience",
            subfields=["Predictive Coding", "Active Inference", "Variational Bayes"],
            metadata={"authors": ["Karl Friston"], "venue": "Journal of Physiology-Paris"}
        )
    ]

    edges: List[Edge] = [
        # 1. Cybernetics -> Information Theory & Feedback
        Edge(
            id="e_cyb_math_shannon",
            source="field:cybernetics",
            target="field:information_theory",
            relation=EdgeType.CONCEPTUAL_RELATION,
            epistemic_status=EpistemicStatus.VERIFIED,
            confidence=0.98,
            reasoning="Wiener and Shannon collaborated at MIT during WWII on radar fire control and statistical filtering, creating cybernetics and information theory concurrently.",
            temporal_validity=1948
        ),
        # 2. Bellman Equation -> Reinforcement Learning
        Edge(
            id="e_bellman_rl",
            source="math:bellman_equation",
            target="field:reinforcement_learning",
            relation=EdgeType.MATHEMATICAL_BASIS,
            epistemic_status=EpistemicStatus.VERIFIED,
            confidence=0.99,
            reasoning="Reinforcement learning formalizes state-value and action-value functions directly upon Bellman's principle of optimality and dynamic programming.",
            temporal_validity=1957
        ),
        # 3. Minsky-Papert XOR Critique of Perceptron
        Edge(
            id="e_minsky_critique_perceptron",
            source="paper:minsky_papert_1969",
            target="algo:perceptron",
            relation=EdgeType.CRITIQUES,
            epistemic_status=EpistemicStatus.VERIFIED,
            confidence=1.0,
            reasoning="Minsky and Papert mathematically proved that single-layer perceptrons cannot learn linearly non-separable functions such as XOR.",
            temporal_validity=1969
        ),
        # 4. Werbos Backpropagation overcoming XOR
        Edge(
            id="e_werbos_overcomes_minsky",
            source="paper:werbos_1974",
            target="paper:minsky_papert_1969",
            relation=EdgeType.CONTRADICTS,
            epistemic_status=EpistemicStatus.VERIFIED,
            confidence=0.95,
            reasoning="Werbos demonstrated that generalized backpropagation allows multilayer neural networks to learn internal representations, resolving the XOR roadblock.",
            temporal_validity=1974
        ),
        # 5. Rumelhart, Hinton 1986 extends Werbos
        Edge(
            id="e_rumelhart_extends_werbos",
            source="paper:rumelhart_hinton_1986",
            target="paper:werbos_1974",
            relation=EdgeType.REDISCOVERS,
            epistemic_status=EpistemicStatus.VERIFIED,
            confidence=0.92,
            reasoning="Rumelhart, Hinton, and Williams independently popularized backpropagation for general connectionist architectures in Nature 1986.",
            temporal_validity=1986
        ),
        # 6. Cognitive Selective Attention -> Vaswani Attention Mechanism
        Edge(
            id="e_cog_att_to_vaswani",
            source="cog:selective_attention",
            target="paper:vaswani_2017",
            relation=EdgeType.COGNITIVE_ANALOGY,
            epistemic_status=EpistemicStatus.INFERRED,
            confidence=0.88,
            reasoning="Artificial self-attention computationally emulates human selective attention by allocating dynamic routing weights over context representations.",
            temporal_validity=2017
        ),
        # 7. Bahdanau 2014 -> Vaswani 2017
        Edge(
            id="e_bahdanau_vaswani",
            source="paper:vaswani_2017",
            target="paper:bahdanau_2014",
            relation=EdgeType.BUILDS_ON,
            epistemic_status=EpistemicStatus.VERIFIED,
            confidence=0.99,
            reasoning="Vaswani et al. replaced Bahdanau's recurrent alignment mechanism with pure matrix-multiplied scaled dot-product attention.",
            temporal_validity=2017
        ),
        # 8. Statistical Physics -> Diffusion Models
        Edge(
            id="e_physics_to_diffusion",
            source="paper:sohl_dickstein_2015",
            target="model:diffusion",
            relation=EdgeType.MATHEMATICAL_BASIS,
            epistemic_status=EpistemicStatus.VERIFIED,
            confidence=0.97,
            reasoning="Sohl-Dickstein imported non-equilibrium thermodynamic equations (Langevin dynamics and reverse diffusion) directly into machine learning.",
            temporal_validity=2015
        ),
        # 9. Predictive Processing -> Modern Variational Generative Models
        Edge(
            id="e_predictive_to_generative",
            source="cog:predictive_processing",
            target="math:variational_inference",
            relation=EdgeType.BRIDGES,
            epistemic_status=EpistemicStatus.INFERRED,
            confidence=0.89,
            reasoning="Friston's Free Energy Principle and Rao-Ballard predictive coding formalize cortical computation as hierarchical variational inference minimizing prediction errors.",
            temporal_validity=2006
        ),
        # 10. Cybernetics -> Modern AI Agents
        Edge(
            id="e_cybernetics_to_agents",
            source="field:cybernetics",
            target="concept:ai_agent",
            relation=EdgeType.BRIDGES,
            epistemic_status=EpistemicStatus.INFERRED,
            confidence=0.91,
            reasoning="Autonomous LLM agents with perception-action-reflection loops instantiate Norbert Wiener's classic cybernetic definition of purposeful self-regulating feedback mechanisms.",
            temporal_validity=2023
        )
    ]

    return nodes, edges

def get_full_seed_data() -> Tuple[List[Node], List[Edge]]:
    from .lineage_seed import get_lineage_seed
    nodes, edges = get_historical_seed_data()
    extra_nodes, extra_edges = get_lineage_seed()
    return nodes + extra_nodes, edges + extra_edges


async def seed_knowledge_graph(graph_engine: BaseGraphEngine):
    """
    Seed the graph with curated scientific history, idempotently.

    Missing seed nodes and edges are added on every start (existing ones, including any
    researcher feedback on them, are left untouched), then legacy data is repaired.
    """
    nodes, edges = get_full_seed_data()
    added_nodes = added_edges = 0

    async with graph_engine.batch():
        for node in nodes:
            if not await graph_engine.get_node(node.id):
                await graph_engine.add_node(node)
                added_nodes += 1

        existing = await graph_engine.list_edges(limit=None)
        triples = {(e.source, e.relation, e.target) for e in existing}
        known_ids = {e.id for e in existing}
        for edge in edges:
            if edge.id in known_ids or (edge.source, edge.relation, edge.target) in triples:
                continue
            await graph_engine.add_edge(edge)
            added_edges += 1

        repaired = await repair_graph(graph_engine)

    await graph_engine.compute_metrics()
    if added_nodes or added_edges or repaired:
        print(f"[Seed] Added {added_nodes} seed nodes and {added_edges} seed edges; repaired {repaired} relationships.")


async def repair_graph(graph_engine: BaseGraphEngine) -> int:
    """
    Fix data written by earlier versions:
      * the Bahdanau→Vaswani BUILDS_ON edge pointed the wrong way;
      * edge IDs built from truncated node IDs collided, so most author/concept links of
        harvested papers overwrote each other. They are rebuilt from paper metadata.
    """
    from ..ontology.ids import make_edge_id

    repaired = 0
    bahdanau = await graph_engine.get_edge("e_bahdanau_vaswani")
    if bahdanau and bahdanau.source == "paper:bahdanau_2014":
        bahdanau.source, bahdanau.target = "paper:vaswani_2017", "paper:bahdanau_2014"
        await graph_engine.add_edge(bahdanau)
        repaired += 1

    edges = await graph_engine.list_edges(limit=None)
    triples = {(e.source, e.relation, e.target) for e in edges}

    async def ensure(source: str, relation: EdgeType, target: str, reasoning: str, status: EpistemicStatus, confidence: float):
        nonlocal repaired
        if (source, relation, target) in triples or not await graph_engine.get_node(target):
            return
        await graph_engine.add_edge(Edge(
            id=make_edge_id(source, relation.value, target), source=source, target=target,
            relation=relation, epistemic_status=status, confidence=confidence, reasoning=reasoning,
        ))
        triples.add((source, relation, target))
        repaired += 1

    for paper in await graph_engine.list_nodes(node_type=NodeType.PAPER, limit=100000):
        for author in (paper.metadata.get("authors") or [])[:3]:
            if isinstance(author, str) and author:
                legacy_id = f"author:{author.lower().replace(' ', '_')}"
                await ensure(paper.id, EdgeType.AUTHORED_BY, legacy_id,
                             "Authorship recorded in the bibliographic metadata.", EpistemicStatus.VERIFIED, 1.0)
        concept_names = paper.metadata.get("concepts") or paper.subfields or []
        for name in concept_names[:3]:
            if isinstance(name, str) and name:
                await ensure(paper.id, EdgeType.USES, f"concept:{name.lower().replace(' ', '_')}",
                             f"Classified under '{name}' by the source catalog.", EpistemicStatus.INFERRED, 0.85)
    return repaired
