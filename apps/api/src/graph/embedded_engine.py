import asyncio
import json
import os
import time
from contextlib import asynccontextmanager
from pathlib import Path
from typing import List, Optional, Dict, Any, Set
import networkx as nx

from .base import BaseGraphEngine
from ..ontology.nodes import Node, NodeType
from ..ontology.edges import Edge, EdgeType
from ..core.config import settings


class EmbeddedGraphEngine(BaseGraphEngine):
    """
    Zero-dependency graph engine: NetworkX in memory, persisted to a JSON file.

    Writes are atomic (temp file + rename) so a crash or a sync client such as
    OneDrive never sees a half-written store, and bulk operations can be wrapped in
    ``async with engine.batch():`` to persist once instead of after every mutation.
    """

    def __init__(self, storage_path: Optional[Path] = None):
        self.storage_path = Path(storage_path or settings.GRAPH_STORAGE_PATH)
        self.graph = nx.MultiDiGraph()
        self.nodes_dict: Dict[str, Node] = {}
        self.edges_dict: Dict[str, Edge] = {}
        self.lock = asyncio.Lock()
        self._batch_depth = 0
        self._pending_save = False
        self._metrics_dirty = True
        self._metrics_cache: Dict[str, Any] = {}
        self._load()

    # ─── Persistence ──────────────────────────────────────────────────────────

    def _load(self):
        """Load graph state from local disk if it exists."""
        if not self.storage_path.exists() or self.storage_path.stat().st_size == 0:
            return
        try:
            with open(self.storage_path, "r", encoding="utf-8") as f:
                data = json.load(f)
        except Exception as e:
            print(f"[EmbeddedGraphEngine] Failed reading graph store {self.storage_path}: {e}")
            return

        for n_data in data.get("nodes", []):
            try:
                self._put_node(Node(**n_data))
            except Exception as e:
                print(f"[EmbeddedGraphEngine] Skipping invalid node {n_data.get('id')}: {e}")
        for e_data in data.get("edges", []):
            try:
                self._put_edge(Edge(**e_data))
            except Exception as e:
                print(f"[EmbeddedGraphEngine] Skipping invalid edge {e_data.get('id')}: {e}")

    def _save(self):
        """Persist graph state atomically (or defer it while a batch is open)."""
        self._metrics_dirty = True
        if self._batch_depth > 0:
            self._pending_save = True
            return
        self.storage_path.parent.mkdir(parents=True, exist_ok=True)
        data = {
            "nodes": [n.model_dump(mode="json") for n in self.nodes_dict.values()],
            "edges": [e.model_dump(mode="json") for e in self.edges_dict.values()],
        }
        tmp_path = self.storage_path.with_suffix(self.storage_path.suffix + ".tmp")
        with open(tmp_path, "w", encoding="utf-8") as f:
            json.dump(data, f, indent=2, default=str)
        # On Windows, antivirus scanners and sync clients (OneDrive) briefly lock files;
        # os.replace then raises PermissionError, so retry for up to ~2 seconds.
        for attempt in range(20):
            try:
                os.replace(tmp_path, self.storage_path)
                break
            except PermissionError:
                if attempt == 19:
                    raise
                time.sleep(0.1)
        self._pending_save = False

    @asynccontextmanager
    async def batch(self):
        """Group many mutations into a single disk write."""
        self._batch_depth += 1
        try:
            yield self
        finally:
            self._batch_depth -= 1
            if self._batch_depth == 0 and self._pending_save:
                async with self.lock:
                    self._save()

    # ─── Internal mutation helpers (no locking, no saving) ───────────────────

    def _put_node(self, node: Node):
        self.nodes_dict[node.id] = node
        self.graph.add_node(
            node.id,
            type=node.type.value,
            name=node.name,
            domain=node.domain,
            temporal_anchor=node.temporal_anchor,
            epistemic_status=node.epistemic_status.value,
        )

    def _put_edge(self, edge: Edge):
        previous = self.edges_dict.get(edge.id)
        if previous and self.graph.has_edge(previous.source, previous.target, key=edge.id):
            # Remove the old multigraph entry so a re-pointed edge leaves no ghost behind
            self.graph.remove_edge(previous.source, previous.target, key=edge.id)
        self.edges_dict[edge.id] = edge
        self.graph.add_edge(
            edge.source,
            edge.target,
            key=edge.id,
            relation=edge.relation.value,
            confidence=edge.confidence,
            epistemic_status=edge.epistemic_status.value,
        )

    # ─── Nodes ────────────────────────────────────────────────────────────────

    async def add_node(self, node: Node) -> Node:
        async with self.lock:
            existing = self.nodes_dict.get(node.id)
            if existing:
                # Keep computed graph metrics on update; they are recomputed lazily
                node.pagerank = node.pagerank if node.pagerank is not None else existing.pagerank
                node.centrality = node.centrality if node.centrality is not None else existing.centrality
            self._put_node(node)
            self._save()
            return node

    async def get_node(self, node_id: str) -> Optional[Node]:
        return self.nodes_dict.get(node_id)

    async def delete_node(self, node_id: str) -> bool:
        async with self.lock:
            if node_id not in self.nodes_dict:
                return False
            del self.nodes_dict[node_id]
            for edge_id in [e.id for e in self.edges_dict.values() if e.source == node_id or e.target == node_id]:
                del self.edges_dict[edge_id]
            if node_id in self.graph:
                self.graph.remove_node(node_id)
            self._save()
            return True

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
            if year_min is not None and (node.temporal_anchor is None or node.temporal_anchor < year_min):
                continue
            if year_max is not None and (node.temporal_anchor is None or node.temporal_anchor > year_max):
                continue
            results.append(node)
        return results[offset:offset + limit]

    # ─── Edges ────────────────────────────────────────────────────────────────

    async def add_edge(self, edge: Edge) -> Edge:
        async with self.lock:
            self._put_edge(edge)
            self._save()
            return edge

    async def get_edge(self, edge_id: str) -> Optional[Edge]:
        return self.edges_dict.get(edge_id)

    async def delete_edge(self, edge_id: str) -> bool:
        async with self.lock:
            edge = self.edges_dict.pop(edge_id, None)
            if not edge:
                return False
            if self.graph.has_edge(edge.source, edge.target, key=edge_id):
                self.graph.remove_edge(edge.source, edge.target, key=edge_id)
            self._save()
            return True

    async def list_edges(
        self,
        source_id: Optional[str] = None,
        target_id: Optional[str] = None,
        relation_type: Optional[EdgeType] = None,
        limit: Optional[int] = 200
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
            if limit is not None and len(results) >= limit:
                break
        return results

    # ─── Traversal ────────────────────────────────────────────────────────────

    async def get_neighborhood(
        self,
        node_id: str,
        radius: int = 1,
        allowed_relations: Optional[List[EdgeType]] = None
    ) -> Dict[str, Any]:
        if node_id not in self.graph:
            return {"root_id": node_id, "nodes": [], "edges": []}

        visited_nodes: Set[str] = {node_id}
        frontier: Set[str] = {node_id}
        for _ in range(radius):
            next_frontier = set()
            for current in frontier:
                next_frontier.update(self.graph.successors(current))
                next_frontier.update(self.graph.predecessors(current))
            next_frontier -= visited_nodes
            visited_nodes.update(next_frontier)
            frontier = next_frontier

        nodes = [self.nodes_dict[n_id] for n_id in visited_nodes if n_id in self.nodes_dict]
        edges = [
            edge for edge in self.edges_dict.values()
            if edge.source in visited_nodes and edge.target in visited_nodes
            and (allowed_relations is None or edge.relation in allowed_relations)
        ]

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

        # Ignore edges a researcher has rejected (confidence ≤ 0.05) when tracing lineage
        undirected = nx.Graph()
        undirected.add_nodes_from(self.graph.nodes())
        for u, v, attrs in self.graph.edges(data=True):
            if attrs.get("confidence", 1.0) > 0.05:
                undirected.add_edge(u, v)

        try:
            path_nodes = nx.shortest_path(undirected, source=source_id, target=target_id)
        except (nx.NetworkXNoPath, nx.NodeNotFound):
            return None
        if len(path_nodes) - 1 > max_depth:
            return None

        path_steps = []
        for u, v in zip(path_nodes, path_nodes[1:]):
            # Prefer the strongest edge connecting u and v in either direction
            candidates = [
                e for e in self.edges_dict.values()
                if ((e.source == u and e.target == v) or (e.source == v and e.target == u)) and e.confidence > 0.05
            ]
            connecting_edge = max(candidates, key=lambda e: e.confidence) if candidates else None
            path_steps.append({
                "from_node": self.nodes_dict.get(u),
                "to_node": self.nodes_dict.get(v),
                "edge": connecting_edge
            })
        return path_steps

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

        def in_domain(n: Node, d: str) -> bool:
            return d in n.domain.lower() or any(d in s.lower() for s in n.subfields)

        for node_id, node in self.nodes_dict.items():
            if node_id not in self.graph:
                continue
            neighbors = set(self.graph.successors(node_id)) | set(self.graph.predecessors(node_id))
            linked_a: List[str] = []
            linked_b: List[str] = []

            for n_id in neighbors:
                nbr = self.nodes_dict.get(n_id)
                if not nbr:
                    continue
                if in_domain(nbr, d_a_low):
                    linked_a.append(nbr.name)
                if in_domain(nbr, d_b_low):
                    linked_b.append(nbr.name)

            # The node itself can sit in one domain and link out to the other
            if in_domain(node, d_a_low) and linked_b:
                linked_a.append(node.name)
            if in_domain(node, d_b_low) and linked_a:
                linked_b.append(node.name)

            if linked_a and linked_b:
                linked_a = list(dict.fromkeys(linked_a))
                linked_b = list(dict.fromkeys(linked_b))
                bridges.append({
                    "bridge_node": node.model_dump(mode="json"),
                    "connected_domain_a": linked_a,
                    "connected_domain_b": linked_b,
                    "bridge_strength": len(linked_a) + len(linked_b),
                    "evidence_type": "GRAPH_TOPOLOGY"
                })

        # Sparse graph fallback: textual overlap only. Flagged so the UI can show it as weaker evidence.
        if not bridges:
            for node in self.nodes_dict.values():
                text = f"{node.name} {node.description} {' '.join(node.subfields)}".lower()
                if d_a_low in text and d_b_low in text:
                    bridges.append({
                        "bridge_node": node.model_dump(mode="json"),
                        "connected_domain_a": [],
                        "connected_domain_b": [],
                        "bridge_strength": 1,
                        "evidence_type": "TEXTUAL_MENTION"
                    })

        bridges.sort(key=lambda x: x["bridge_strength"], reverse=True)
        return bridges[:top_k]

    async def compute_metrics(self) -> Dict[str, Any]:
        """Compute PageRank and betweenness centrality (cached until the graph changes)."""
        if len(self.graph) == 0:
            return {"total_nodes": 0, "total_edges": 0, "pagerank_computed": False}

        if self._metrics_dirty or not self._metrics_cache:
            simple_g = nx.DiGraph(self.graph)
            try:
                pagerank = nx.pagerank(simple_g, alpha=0.85, max_iter=200)
                # Exact betweenness is O(VE); sample pivots on large graphs
                k = min(len(simple_g), 200) if len(simple_g) > 400 else None
                betweenness = nx.betweenness_centrality(simple_g, k=k, seed=42)
            except Exception:
                pagerank = {n: 1.0 / len(simple_g) for n in simple_g.nodes()}
                betweenness = {n: 0.0 for n in simple_g.nodes()}

            for n_id, pr in pagerank.items():
                if n_id in self.nodes_dict:
                    self.nodes_dict[n_id].pagerank = round(pr, 5)
                    self.nodes_dict[n_id].centrality = round(betweenness.get(n_id, 0.0), 5)

            self._metrics_cache = {"pagerank_computed": True}
            self._metrics_dirty = False

        return {
            "total_nodes": len(self.nodes_dict),
            "total_edges": len(self.edges_dict),
            **self._metrics_cache
        }
