import asyncio
import json
import os
from pathlib import Path
from typing import List, Optional, Dict, Any, Set
import networkx as nx

from .base import BaseGraphEngine
from ..ontology.nodes import Node, NodeType
from ..ontology.edges import Edge, EdgeType
from ..ontology.epistemic import EpistemicStatus
from ..core.config import settings

class EmbeddedGraphEngine(BaseGraphEngine):
    def __init__(self, storage_path: Optional[Path] = None):
        self.storage_path = storage_path or settings.GRAPH_STORAGE_PATH
        self.graph = nx.MultiDiGraph()
        self.nodes_dict: Dict[str, Node] = {}
        self.edges_dict: Dict[str, Edge] = {}
        self.lock = asyncio.Lock()
        self._load()

    def _load(self):
        """Load graph state from local disk if it exists."""
        if self.storage_path.exists():
            try:
                with open(self.storage_path, "r", encoding="utf-8") as f:
                    data = json.load(f)
                    for n_data in data.get("nodes", []):
                        node = Node(**n_data)
                        self.nodes_dict[node.id] = node
                        self.graph.add_node(
                            node.id,
                            type=node.type.value,
                            name=node.name,
                            domain=node.domain,
                            temporal_anchor=node.temporal_anchor,
                            epistemic_status=node.epistemic_status.value
                        )
                    for e_data in data.get("edges", []):
                        edge = Edge(**e_data)
                        self.edges_dict[edge.id] = edge
                        self.graph.add_edge(
                            edge.source,
                            edge.target,
                            key=edge.id,
                            relation=edge.relation.value,
                            confidence=edge.confidence,
                            epistemic_status=edge.epistemic_status.value
                        )
            except Exception as e:
                print(f"[EmbeddedGraphEngine] Failed loading graph: {e}")

    def _save(self):
        """Persist graph state to local storage."""
        self.storage_path.parent.mkdir(parents=True, exist_ok=True)
        data = {
            "nodes": [n.model_dump(mode="json") for n in self.nodes_dict.values()],
            "edges": [e.model_dump(mode="json") for e in self.edges_dict.values()]
        }
        with open(self.storage_path, "w", encoding="utf-8") as f:
            json.dump(data, f, indent=2, default=str)

    async def add_node(self, node: Node) -> Node:
        async with self.lock:
            self.nodes_dict[node.id] = node
            self.graph.add_node(
                node.id,
                type=node.type.value,
                name=node.name,
                domain=node.domain,
                temporal_anchor=node.temporal_anchor,
                epistemic_status=node.epistemic_status.value
            )
            self._save()
            return node

    async def get_node(self, node_id: str) -> Optional[Node]:
        return self.nodes_dict.get(node_id)

    async def list_nodes(
        self,
        node_type: Optional[NodeType] = None,
        domain: Optional[str] = None,
        year_min: Optional[int] = None,
        year_max: Optional[int] = None,
        limit: int = 100,
        offset: int = 0
    ) -> List[Node]:
        results = []
        for node in self.nodes_dict.values():
            if node_type and node.type != node_type:
                continue
            if domain and domain.lower() not in node.domain.lower():
                continue
            if year_min and (node.temporal_anchor is None or node.temporal_anchor < year_min):
                continue
            if year_max and (node.temporal_anchor is None or node.temporal_anchor > year_max):
                continue
            results.append(node)
        return results[offset:offset + limit]

    async def add_edge(self, edge: Edge) -> Edge:
        async with self.lock:
            self.edges_dict[edge.id] = edge
            # Ensure endpoints exist
            if edge.source not in self.graph:
                self.graph.add_node(edge.source)
            if edge.target not in self.graph:
                self.graph.add_node(edge.target)

            self.graph.add_edge(
                edge.source,
                edge.target,
                key=edge.id,
                relation=edge.relation.value,
                confidence=edge.confidence,
                epistemic_status=edge.epistemic_status.value
            )
            self._save()
            return edge

    async def get_edge(self, edge_id: str) -> Optional[Edge]:
        return self.edges_dict.get(edge_id)

    async def list_edges(
        self,
        source_id: Optional[str] = None,
        target_id: Optional[str] = None,
        relation_type: Optional[EdgeType] = None,
        limit: int = 200
    ) -> List[Edge]:
        results = []
        for edge in self.edges_dict.values():
            if source_id and edge.source != source_id:
                continue
            if target_id and edge.target != target_id:
                continue
            if relation_type and edge.relation != relation_type:
                continue
            results.append(edge)
            if len(results) >= limit:
                break
        return results

    async def get_neighborhood(
        self,
        node_id: str,
        radius: int = 1,
        allowed_relations: Optional[List[EdgeType]] = None
    ) -> Dict[str, Any]:
        if node_id not in self.graph:
            return {"nodes": [], "edges": []}

        # BFS neighborhood exploration
        visited_nodes: Set[str] = {node_id}
        frontier: Set[str] = {node_id}
        for _ in range(radius):
            next_frontier = set()
            for current in frontier:
                # Successors and predecessors
                for succ in self.graph.successors(current):
                    next_frontier.add(succ)
                for pred in self.graph.predecessors(current):
                    next_frontier.add(pred)
            visited_nodes.update(next_frontier)
            frontier = next_frontier

        # Gather matched nodes and interconnecting edges
        nodes = [self.nodes_dict[n_id] for n_id in visited_nodes if n_id in self.nodes_dict]
        edges = []
        for edge in self.edges_dict.values():
            if edge.source in visited_nodes and edge.target in visited_nodes:
                if allowed_relations is None or edge.relation in allowed_relations:
                    edges.append(edge)

        return {
            "root_id": node_id,
            "nodes": [n.model_dump(mode="json") for n in nodes],
            "edges": [e.model_dump(mode="json") for e in edges]
        }

    async def find_shortest_path(
        self,
        source_id: str,
        target_id: str,
        max_depth: int = 6
    ) -> Optional[List[Dict[str, Any]]]:
        if source_id not in self.graph or target_id not in self.graph:
            return None

        # Build undirected view for intellectual connectivity exploration
        undirected = self.graph.to_undirected(as_view=True)
        try:
            path_nodes = nx.shortest_path(undirected, source=source_id, target=target_id)
            if len(path_nodes) - 1 > max_depth:
                return None

            path_steps = []
            for i in range(len(path_nodes) - 1):
                u = path_nodes[i]
                v = path_nodes[i + 1]
                # Find direct or reverse edge connecting u and v
                connecting_edge = None
                for e in self.edges_dict.values():
                    if (e.source == u and e.target == v) or (e.source == v and e.target == u):
                        connecting_edge = e
                        break
                path_steps.append({
                    "from_node": self.nodes_dict.get(u),
                    "to_node": self.nodes_dict.get(v),
                    "edge": connecting_edge
                })
            return path_steps
        except nx.NetworkXNoPath:
            return None

    async def find_cross_domain_bridges(
        self,
        domain_a: str,
        domain_b: str,
        top_k: int = 10
    ) -> List[Dict[str, Any]]:
        """Discover nodes that link directly or conceptually between domain_a and domain_b."""
        bridges = []
        d_a_low = domain_a.lower()
        d_b_low = domain_b.lower()

        for node_id, node in self.nodes_dict.items():
            neighbors = set(self.graph.successors(node_id)).union(set(self.graph.predecessors(node_id)))
            has_domain_a = False
            has_domain_b = False
            linked_a = []
            linked_b = []

            # Check if this node itself bridges both domains in its subfields or metadata
            node_subfields = [s.lower() for s in node.subfields]
            node_domain = node.domain.lower()

            for n_id in neighbors:
                nbr = self.nodes_dict.get(n_id)
                if not nbr:
                    continue
                nbr_dom = nbr.domain.lower()
                nbr_subs = [s.lower() for s in nbr.subfields]

                if d_a_low in nbr_dom or any(d_a_low in s for s in nbr_subs):
                    has_domain_a = True
                    linked_a.append(nbr.name)
                if d_b_low in nbr_dom or any(d_b_low in s for s in nbr_subs):
                    has_domain_b = True
                    linked_b.append(nbr.name)

            # Node itself can be in domain_a and linked to domain_b, or vice-versa
            if (d_a_low in node_domain or any(d_a_low in s for s in node_subfields)) and linked_b:
                has_domain_a = True
                linked_a.append(node.name)
            if (d_b_low in node_domain or any(d_b_low in s for s in node_subfields)) and linked_a:
                has_domain_b = True
                linked_b.append(node.name)

            if has_domain_a and has_domain_b:
                bridges.append({
                    "bridge_node": node.model_dump(mode="json"),
                    "connected_domain_a": list(dict.fromkeys(linked_a)),
                    "connected_domain_b": list(dict.fromkeys(linked_b)),
                    "bridge_strength": len(linked_a) + len(linked_b)
                })

        # Fallback if graph is sparse: discover nodes with conceptual overlap across domains
        if len(bridges) == 0:
            for node_id, node in self.nodes_dict.items():
                text = f"{node.name} {node.description} {' '.join(node.subfields)}".lower()
                if (d_a_low in text or any(word in text for word in d_a_low.split())) and \
                   (d_b_low in text or any(word in text for word in d_b_low.split())):
                    bridges.append({
                        "bridge_node": node.model_dump(mode="json"),
                        "connected_domain_a": [f"{domain_a} Concept Space"],
                        "connected_domain_b": [f"{domain_b} Formalism"],
                        "bridge_strength": 5
                    })

        bridges.sort(key=lambda x: x["bridge_strength"], reverse=True)
        return bridges[:top_k]

    async def compute_metrics(self) -> Dict[str, Any]:
        """Compute PageRank, degree centrality, and betweenness centrality."""
        if len(self.graph) == 0:
            return {}

        simple_g = nx.DiGraph(self.graph)
        try:
            pagerank = nx.pagerank(simple_g, alpha=0.85, max_iter=200)
            betweenness = nx.betweenness_centrality(simple_g)
        except Exception:
            pagerank = {n: 1.0 / len(simple_g) for n in simple_g.nodes()}
            betweenness = {n: 0.0 for n in simple_g.nodes()}

        for n_id, pr in pagerank.items():
            if n_id in self.nodes_dict:
                self.nodes_dict[n_id].pagerank = round(pr, 5)
                self.nodes_dict[n_id].centrality = round(betweenness.get(n_id, 0.0), 5)

        return {
            "total_nodes": len(self.nodes_dict),
            "total_edges": len(self.edges_dict),
            "pagerank_computed": True
        }
