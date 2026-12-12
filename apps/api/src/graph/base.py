from abc import ABC, abstractmethod
from contextlib import asynccontextmanager
from typing import List, Optional, Dict, Any, Tuple
from ..ontology.nodes import Node, NodeType
from ..ontology.edges import Edge, EdgeType

class BaseGraphEngine(ABC):
    @abstractmethod
    async def add_node(self, node: Node) -> Node:
        """Insert or update a node in the knowledge graph."""
        pass

    @abstractmethod
    async def get_node(self, node_id: str) -> Optional[Node]:
        """Retrieve a node by its identifier."""
        pass

    @abstractmethod
    async def list_nodes(
        self,
        node_type: Optional[NodeType] = None,
        domain: Optional[str] = None,
        year_min: Optional[int] = None,
        year_max: Optional[int] = None,
        limit: int = 100,
        offset: int = 0
    ) -> List[Node]:
        """Query nodes matching filters."""
        pass

    @abstractmethod
    async def add_edge(self, edge: Edge) -> Edge:
        """Insert or update a directed relationship between nodes."""
        pass

    @abstractmethod
    async def get_edge(self, edge_id: str) -> Optional[Edge]:
        """Retrieve an edge by its identifier."""
        pass

    @abstractmethod
    async def list_edges(
        self,
        source_id: Optional[str] = None,
        target_id: Optional[str] = None,
        relation_type: Optional[EdgeType] = None,
        limit: int = 200
    ) -> List[Edge]:
        """Query edges matching filters."""
        pass

    @abstractmethod
    async def get_neighborhood(
        self,
        node_id: str,
        radius: int = 1,
        allowed_relations: Optional[List[EdgeType]] = None
    ) -> Dict[str, Any]:
        """Retrieve subgraph around node_id within radius k."""
        pass

    @abstractmethod
    async def find_shortest_path(
        self,
        source_id: str,
        target_id: str,
        max_depth: int = 6
    ) -> Optional[List[Dict[str, Any]]]:
        """Find the intellectual path between two nodes."""
        pass

    @abstractmethod
    async def find_cross_domain_bridges(
        self,
        domain_a: str,
        domain_b: str,
        top_k: int = 10
    ) -> List[Dict[str, Any]]:
        """Identify intermediary concepts or papers bridging two distinct domains."""
        pass

    @abstractmethod
    async def compute_metrics(self) -> Dict[str, Any]:
        """Compute PageRank, centrality, and community structure."""
        pass

    @abstractmethod
    async def delete_node(self, node_id: str) -> bool:
        """Remove a node and every edge touching it. Returns False if it did not exist."""
        pass

    @abstractmethod
    async def delete_edge(self, edge_id: str) -> bool:
        """Remove a single edge. Returns False if it did not exist."""
        pass

    @asynccontextmanager
    async def batch(self):
        """Group many mutations; engines that buffer writes override this."""
        yield self
