from fastapi import APIRouter, Query
from typing import Optional, Dict, Any, List
from datetime import datetime
from ..graph import get_graph_engine
from ..ontology.nodes import NodeType

router = APIRouter(prefix="/api/timeline", tags=["Timeline"])

@router.get("")
async def get_timeline(
    domain: Optional[str] = None,
    start_year: int = Query(default=1940),
    end_year: Optional[int] = Query(default=None)
):
    end_year = end_year or datetime.utcnow().year
    engine = get_graph_engine()
    all_nodes = await engine.list_nodes(domain=domain, year_min=start_year, year_max=end_year, limit=100000)

    # Personal notes and people are not historical milestones
    timeline_nodes = [
        n for n in all_nodes
        if n.temporal_anchor is not None and n.type not in (NodeType.NOTE, NodeType.AUTHOR)
    ]
    timeline_nodes.sort(key=lambda x: x.temporal_anchor)

    # Group by decades
    decades: Dict[str, List[Dict[str, Any]]] = {}
    for node in timeline_nodes:
        decade_str = f"{(node.temporal_anchor // 10) * 10}s"
        if decade_str not in decades:
            decades[decade_str] = []
        decades[decade_str].append(node.model_dump(mode="json"))

    # Extract historical periods
    periods = [
        {"name": "Cybernetics & Foundations", "start": 1940, "end": 1956, "description": "Formulation of information theory, feedback mechanisms, and binary threshold neural models."},
        {"name": "Early AI & Symbolic Reasoning", "start": 1956, "end": 1974, "description": "Dartmouth conference, Rosenblatt Perceptron, LISP, and the Minsky-Papert XOR critique."},
        {"name": "First AI Winter & Backprop Origins", "start": 1974, "end": 1980, "description": "Funding contraction; Werbos formulates backpropagation in Harvard thesis."},
        {"name": "Connectionist Renaissance", "start": 1980, "end": 1995, "description": "Hopfield networks, Rumelhart-Hinton-Williams backprop in Nature, Q-learning, early CNNs."},
        {"name": "Statistical Machine Learning & Kernel Era", "start": 1995, "end": 2006, "description": "SVMs, Random Forests, Bayesian graphical models, LSTM invention."},
        {"name": "Deep Learning Explosion", "start": 2006, "end": 2017, "description": "Deep Belief Nets, AlexNet ImageNet victory, GANs, VAEs, Soft Attention."},
        {"name": "Transformer & Foundation Model Era", "start": 2017, "end": end_year, "description": "Transformers, Self-Attention, Large Language Models, Diffusion Models, Autonomous AI Agents."}
    ]

    return {
        "start_year": start_year,
        "end_year": end_year,
        "total_events": len(timeline_nodes),
        "decades": decades,
        "periods": periods,
        "chronological_stream": [n.model_dump(mode="json") for n in timeline_nodes]
    }
