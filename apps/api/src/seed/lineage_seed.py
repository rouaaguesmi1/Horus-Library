"""
Primary sources and documented lineage edges that connect the historical seed into
traversable chains (e.g. Cybernetics → Bellman → Reinforcement Learning → LLM agents,
McCulloch–Pitts → Perceptron → Backpropagation → Deep Learning).

Edge convention (used throughout the graph): ``source RELATION target`` reads as a
sentence, e.g. ``Vaswani 2017 BUILDS_ON Bahdanau 2014`` and
``Bellman Equation MATHEMATICAL_BASIS Reinforcement Learning``.
"""
from typing import List, Tuple

from ..ontology.nodes import Node, NodeType
from ..ontology.edges import Edge, EdgeType
from ..ontology.epistemic import EpistemicStatus

V, I = EpistemicStatus.VERIFIED, EpistemicStatus.INFERRED


def _paper(id, name, year, domain, description, authors, node_type=NodeType.PAPER, **meta) -> Node:
    return Node(
        id=id, type=node_type, name=name, temporal_anchor=year, domain=domain,
        description=description, metadata={"authors": authors, **meta},
    )


def get_lineage_nodes() -> List[Node]:
    return [
        _paper("paper:wiener_1948", "Cybernetics: Or Control and Communication in the Animal and the Machine", 1948,
               "Cybernetics", "Founding text of cybernetics, treating feedback, control and communication as common principles of animals and machines.",
               ["Norbert Wiener"], node_type=NodeType.BOOK),
        _paper("paper:hebb_1949", "The Organization of Behavior", 1949, "Neuroscience",
               "Proposes that a synapse strengthens when the presynaptic cell repeatedly takes part in firing the postsynaptic cell: the basis of Hebbian learning.",
               ["Donald O. Hebb"], node_type=NodeType.BOOK),
        _paper("paper:cherry_1953", "Some Experiments on the Recognition of Speech, with One and with Two Ears", 1953,
               "Cognitive Science", "Dichotic listening experiments behind the 'cocktail party problem', opening the experimental study of selective attention.",
               ["E. Colin Cherry"], doi="10.1121/1.1907229"),
        _paper("paper:bellman_1957", "Dynamic Programming", 1957, "Mathematics",
               "Introduces dynamic programming and the principle of optimality for multi-stage decision processes, yielding the Bellman equation.",
               ["Richard Bellman"], node_type=NodeType.BOOK),
        _paper("paper:rosenblatt_1958", "The Perceptron: A Probabilistic Model for Information Storage and Organization in the Brain", 1958,
               "Machine Learning", "Introduces the perceptron, a trainable threshold-unit network with an error-driven weight update rule.",
               ["Frank Rosenblatt"], doi="10.1037/h0042519"),
        _paper("paper:watkins_1989", "Learning from Delayed Rewards", 1989, "Reinforcement Learning",
               "PhD thesis introducing Q-learning, a model-free temporal-difference method for learning optimal action values.",
               ["Christopher J. C. H. Watkins"]),
        _paper("paper:hochreiter_1997", "Long Short-Term Memory", 1997, "Deep Learning",
               "Introduces the LSTM cell, whose gated constant error carousel lets recurrent networks learn long-range dependencies.",
               ["Sepp Hochreiter", "Jürgen Schmidhuber"], doi="10.1162/neco.1997.9.8.1735"),
        _paper("paper:rao_ballard_1999", "Predictive coding in the visual cortex: a functional interpretation of some extra-classical receptive-field effects", 1999,
               "Neuroscience", "Hierarchical predictive coding model in which feedback carries predictions and feedforward signals carry prediction errors.",
               ["Rajesh P. N. Rao", "Dana H. Ballard"], doi="10.1038/4580"),
        _paper("paper:kingma_welling_2013", "Auto-Encoding Variational Bayes", 2013, "Deep Learning",
               "Introduces the variational autoencoder and the reparameterization trick for gradient-based variational inference.",
               ["Diederik P. Kingma", "Max Welling"], arxiv_id="1312.6114"),
        _paper("paper:mnih_2015", "Human-level control through deep reinforcement learning", 2015, "Reinforcement Learning",
               "Deep Q-Network (DQN): Q-learning with a convolutional network, experience replay and a target network, reaching human-level Atari play.",
               ["Volodymyr Mnih", "Koray Kavukcuoglu", "David Silver"], doi="10.1038/nature14236"),
        _paper("paper:ho_2020", "Denoising Diffusion Probabilistic Models", 2020, "Deep Learning",
               "Shows diffusion models trained with a variational bound and a denoising objective generate high-quality images.",
               ["Jonathan Ho", "Ajay Jain", "Pieter Abbeel"], arxiv_id="2006.11239"),
        _paper("paper:brown_2020", "Language Models are Few-Shot Learners", 2020, "Deep Learning",
               "GPT-3: a 175B-parameter autoregressive Transformer that performs new tasks from a few in-context examples without weight updates.",
               ["Tom B. Brown", "Benjamin Mann", "Nick Ryder"], arxiv_id="2005.14165"),
        _paper("paper:yao_2023", "ReAct: Synergizing Reasoning and Acting in Language Models", 2023, "AI Agents",
               "Interleaves chain-of-thought reasoning with tool-using actions, a prompting pattern adopted by many LLM agent frameworks.",
               ["Shunyu Yao", "Jeffrey Zhao", "Dian Yu"], arxiv_id="2210.03629"),
    ]


def _e(source, relation, target, status, confidence, reasoning, year=None) -> Edge:
    return Edge(
        id=f"seed_{source.split(':')[-1]}__{relation.value.lower()}__{target.split(':')[-1]}",
        source=source, target=target, relation=relation, epistemic_status=status,
        confidence=confidence, reasoning=reasoning, temporal_validity=year,
    )


def get_lineage_edges() -> List[Edge]:
    return [
        # Foundations
        _e("paper:wiener_1948", EdgeType.INTRODUCES, "field:cybernetics", V, 0.99, "Wiener coined the term and laid out the field's program of feedback and control.", 1948),
        _e("paper:shannon_1948", EdgeType.INTRODUCES, "math:entropy", V, 0.99, "Shannon defines entropy H = -Σ p log p as the measure of information.", 1948),
        _e("paper:shannon_1948", EdgeType.INTRODUCES, "field:information_theory", V, 0.99, "The paper founded information theory: source coding, channel capacity and noisy-channel coding.", 1948),
        _e("paper:mcculloch_pitts_1943", EdgeType.CONCEPTUAL_RELATION, "field:cybernetics", I, 0.85, "McCulloch was a central figure of the Macy conferences; the logical neuron became a core cybernetic model of the brain.", 1946),
        _e("field:cybernetics", EdgeType.CONCEPTUAL_RELATION, "field:cognitive_science", I, 0.8, "Cybernetic models of feedback and information processing in organisms fed directly into the cognitive revolution.", 1956),
        _e("paper:turing_1950", EdgeType.CONCEPTUAL_RELATION, "field:cognitive_science", I, 0.75, "Turing framed machine intelligence as an empirical, behavioural question that cognitive science and AI took up.", 1950),

        # Control → reinforcement learning → agents
        _e("paper:bellman_1957", EdgeType.INTRODUCES, "math:bellman_equation", V, 0.99, "The principle of optimality yields the recursive Bellman equation for value functions.", 1957),
        _e("field:cybernetics", EdgeType.CONCEPTUAL_RELATION, "math:bellman_equation", I, 0.75, "Both formalize goal-directed sequential feedback control; dynamic programming gives the optimal-control recursion for such loops.", 1957),
        _e("math:markov_decision_process", EdgeType.MATHEMATICAL_BASIS, "field:reinforcement_learning", V, 0.97, "Reinforcement learning problems are formalized as Markov decision processes.", 1957),
        _e("math:bellman_equation", EdgeType.MATHEMATICAL_BASIS, "algo:q_learning", V, 0.98, "Q-learning iteratively applies the Bellman optimality equation to sampled transitions.", 1989),
        _e("paper:watkins_1989", EdgeType.INTRODUCES, "algo:q_learning", V, 0.99, "Watkins' thesis introduced Q-learning.", 1989),
        _e("algo:q_learning", EdgeType.BUILDS_ON, "paper:sutton_1988", I, 0.88, "Q-learning is a temporal-difference control method, extending Sutton's TD prediction to action values.", 1989),
        _e("paper:sutton_1988", EdgeType.CONCEPTUAL_RELATION, "field:reinforcement_learning", V, 0.95, "Temporal-difference learning became a cornerstone method of reinforcement learning.", 1988),
        _e("paper:mnih_2015", EdgeType.EXTENDS, "algo:q_learning", V, 0.97, "DQN combines Q-learning with deep convolutional function approximation.", 2015),
        _e("concept:ai_agent", EdgeType.BUILDS_ON, "field:reinforcement_learning", I, 0.82, "Agent loops of observation, action and feedback adopt RL's agent–environment framing, and the underlying LLMs are tuned with RL from human feedback.", 2023),
        _e("concept:ai_agent", EdgeType.BUILDS_ON, "concept:in_context_learning", V, 0.9, "LLM agents are steered by prompts, tool descriptions and examples placed in context rather than by retraining.", 2023),
        _e("paper:yao_2023", EdgeType.PROPOSES, "concept:ai_agent", V, 0.92, "ReAct's reason-act-observe loop is a widely adopted pattern for LLM agents.", 2023),

        # Neurons → perceptron → backpropagation → deep learning
        _e("paper:hebb_1949", EdgeType.INTRODUCES, "bio:synaptic_plasticity", V, 0.99, "Hebb's postulate is the origin of Hebbian plasticity.", 1949),
        _e("paper:rosenblatt_1958", EdgeType.INTRODUCES, "algo:perceptron", V, 0.99, "Rosenblatt's paper introduced the perceptron and its learning rule.", 1958),
        _e("algo:perceptron", EdgeType.BUILDS_ON, "paper:mcculloch_pitts_1943", V, 0.95, "Perceptron units are McCulloch–Pitts threshold neurons with learnable weights.", 1958),
        _e("bio:synaptic_plasticity", EdgeType.BIOLOGICAL_INSPIRATION, "algo:perceptron", I, 0.8, "The perceptron's activity-dependent weight update echoes Hebb's idea that connections strengthen with use.", 1958),
        _e("paper:werbos_1974", EdgeType.INTRODUCES, "algo:backpropagation", V, 0.9, "Werbos' thesis described training multilayer networks with reverse-mode differentiation.", 1974),
        _e("paper:rumelhart_hinton_1986", EdgeType.APPLIES, "algo:backpropagation", V, 0.97, "Demonstrated that backpropagation learns useful internal representations in hidden layers.", 1986),
        _e("algo:backpropagation", EdgeType.USES, "math:gradient_descent", V, 0.97, "Backpropagation computes gradients with the chain rule, which gradient descent then follows.", 1974),
        _e("field:deep_learning", EdgeType.BUILDS_ON, "algo:backpropagation", V, 0.97, "Deep networks are trained end-to-end with backpropagated gradients.", 2006),
        _e("math:entropy", EdgeType.MATHEMATICAL_BASIS, "field:deep_learning", I, 0.82, "Cross-entropy, the standard classification and language-modelling loss, derives from Shannon entropy.", 2006),

        # Sequence models → attention → transformers → in-context learning
        _e("paper:hochreiter_1997", EdgeType.INTRODUCES, "arch:lstm", V, 0.99, "The paper introduced the LSTM architecture.", 1997),
        _e("arch:lstm", EdgeType.USES, "algo:backpropagation", V, 0.95, "LSTMs are trained with backpropagation through time.", 1997),
        _e("paper:vaswani_2017", EdgeType.INTRODUCES, "arch:transformer", V, 0.99, "The paper introduced the Transformer architecture.", 2017),
        _e("paper:vaswani_2017", EdgeType.INTRODUCES, "algo:self_attention", V, 0.97, "Defines scaled dot-product attention, softmax(QKᵀ/√d_k)V, and multi-head self-attention.", 2017),
        _e("arch:transformer", EdgeType.USES, "algo:self_attention", V, 0.99, "Self-attention is the Transformer's core sequence-mixing operation.", 2017),
        _e("cog:selective_attention", EdgeType.COGNITIVE_ANALOGY, "algo:self_attention", I, 0.7, "Both allocate limited processing to the most relevant parts of the input; the mechanisms differ substantially.", 2017),
        _e("paper:cherry_1953", EdgeType.INTRODUCES, "cog:selective_attention", V, 0.9, "Cherry's dichotic listening experiments opened the experimental study of selective attention.", 1953),
        _e("paper:brown_2020", EdgeType.INTRODUCES, "concept:in_context_learning", V, 0.93, "GPT-3 documented few-shot in-context learning at scale.", 2020),
        _e("concept:in_context_learning", EdgeType.BUILDS_ON, "arch:transformer", V, 0.95, "In-context learning emerged in large autoregressive Transformer language models.", 2020),

        # Variational inference, predictive coding, diffusion
        _e("math:entropy", EdgeType.MATHEMATICAL_BASIS, "math:variational_inference", I, 0.85, "The KL divergence minimized in variational inference is relative entropy.", 1951),
        _e("paper:rao_ballard_1999", EdgeType.INTRODUCES, "cog:predictive_processing", V, 0.9, "A foundational computational model of hierarchical predictive coding in cortex.", 1999),
        _e("paper:friston_2006", EdgeType.EXTENDS, "cog:predictive_processing", V, 0.9, "The free-energy principle generalizes predictive coding to perception and action.", 2006),
        _e("paper:friston_2006", EdgeType.USES, "math:variational_inference", V, 0.95, "Free energy is a variational bound on surprise.", 2006),
        _e("paper:kingma_welling_2013", EdgeType.USES, "math:variational_inference", V, 0.97, "VAEs perform amortized variational inference by maximizing the ELBO.", 2013),
        _e("paper:ho_2020", EdgeType.EXTENDS, "paper:sohl_dickstein_2015", V, 0.97, "DDPM revisits Sohl-Dickstein's diffusion framework with a simplified denoising objective.", 2020),
        _e("paper:ho_2020", EdgeType.INTRODUCES, "model:diffusion", V, 0.95, "The paper named and popularized denoising diffusion probabilistic models.", 2020),
        _e("model:diffusion", EdgeType.USES, "math:variational_inference", V, 0.9, "Diffusion models are trained on a variational lower bound of the data likelihood.", 2020),
    ]


def get_lineage_seed() -> Tuple[List[Node], List[Edge]]:
    return get_lineage_nodes(), get_lineage_edges()
