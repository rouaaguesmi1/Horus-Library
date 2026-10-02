from typing import List, Optional, Dict, Any
from .base import BaseGraphEngine
from ..ontology.nodes import Node, NodeType
from ..ontology.edges import Edge, EdgeType
from ..core.config import settings

class Neo4jGraphEngine(BaseGraphEngine):
    """Neo4j driver implementation supporting Bolt protocol."""
    def __init__(self, uri: str = settings.NEO4J_URI, auth: tuple = (settings.NEO4J_USERNAME, settings.NEO4J_PASSWORD)):
        self.uri = uri
        self.auth = auth
        self.driver = None
        self._init_driver()

    def _init_driver(self):
        try:
            from neo4j import GraphDatabase
            self.driver = GraphDatabase.driver(self.uri, auth=self.auth)
        except Exception as e:
            print(f"[Neo4jGraphEngine] Neo4j driver initialization warning: {e}")

    async def add_node(self, node: Node) -> Node:
        if not self.driver:
            raise RuntimeError("Neo4j driver not initialized")
        with self.driver.session() as session:
            cypher = f"""
            MERGE (n:{node.type.value} {{id: $id}})
            SET n += $props
            RETURN n
            """
            props = node.model_dump(mode="json")
            session.run(cypher, id=node.id, props=props)
        return node

    async def get_node(self, node_id: str) -> Optional[Node]:
        if not self.driver:
            return None
        with self.driver.session() as session:
            result = session.run("MATCH (n {id: $id}) RETURN n", id=node_id)
            record = result.single()
            if record:
                return Node(**dict(record["n"]))
        return None

    async def list_nodes(
        self,
        node_type: Optional[NodeType] = None,
        domain: Optional[str] = None,
        year_min: Optional[int] = None,
        year_max: Optional[int] = None,
        limit: int = 100,
        offset: int = 0
    ) -> List[Node]:
        if not self.driver:
            return []
        label = f":{node_type.value}" if node_type else ""
        query = f"MATCH (n{label}) RETURN n SKIP $offset LIMIT $limit"
        with self.driver.session() as session:
            result = session.run(query, offset=offset, limit=limit)
            return [Node(**dict(record["n"])) for record in result]

    async def add_edge(self, edge: Edge) -> Edge:
        if not self.driver:
            raise RuntimeError("Neo4j driver not initialized")
        with self.driver.session() as session:
            cypher = f"""
            MATCH (a {{id: $source}}), (b {{id: $target}})
            MERGE (a)-[r:{edge.relation.value} {{id: $id}}]->(b)
            SET r += $props
            RETURN r
            """
            props = edge.model_dump(mode="json")
            session.run(cypher, source=edge.source, target=edge.target, id=edge.id, props=props)
        return edge

    async def get_edge(self, edge_id: str) -> Optional[Edge]:
        if not self.driver:
            return None
        with self.driver.session() as session:
            result = session.run("MATCH ()-[r {id: $id}]->() RETURN r", id=edge_id)
            record = result.single()
            if record:
                return Edge(**dict(record["r"]))
        return None

    async def list_edges(
        self,
        source_id: Optional[str] = None,
        target_id: Optional[str] = None,
        relation_type: Optional[EdgeType] = None,
        limit: int = 200
    ) -> List[Edge]:
        if not self.driver:
            return []
        rel_label = f":{relation_type.value}" if relation_type else ""
        query = f"MATCH (s)-[r{rel_label}]->(t) RETURN r LIMIT $limit"
        with self.driver.session() as session:
            result = session.run(query, limit=limit)
            return [Edge(**dict(rec["r"])) for rec in result]

    async def get_neighborhood(
        self,
        node_id: str,
        radius: int = 1,
        allowed_relations: Optional[List[EdgeType]] = None
    ) -> Dict[str, Any]:
        if not self.driver:
            return {"nodes": [], "edges": []}
        cypher = f"""
        MATCH path = (root {{id: $id}})-[*1..{radius}]-(neighbor)
        RETURN nodes(path) as nodes, relationships(path) as rels
        """
        with self.driver.session() as session:
            result = session.run(cypher, id=node_id)
            nodes = {}
            edges = {}
            for rec in result:
                for n in rec["nodes"]:
                    nodes[n["id"]] = dict(n)
                for r in rec["rels"]:
                    edges[r["id"]] = dict(r)
            return {
                "root_id": node_id,
                "nodes": list(nodes.values()),
                "edges": list(edges.values())
            }

    async def find_shortest_path(
        self,
        source_id: str,
        target_id: str,
        max_depth: int = 6
    ) -> Optional[List[Dict[str, Any]]]:
        if not self.driver:
            return None
        cypher = f"""
        MATCH (a {{id: $source}}), (b {{id: $target}}),
        p = shortestPath((a)-[*..{max_depth}]-(b))
        RETURN p
        """
        with self.driver.session() as session:
            result = session.run(cypher, source=source_id, target=target_id)
            record = result.single()
            if not record:
                return None
            path = record["p"]
            steps = []
            for i in range(len(path.nodes) - 1):
                steps.append({
                    "from_node": dict(path.nodes[i]),
                    "to_node": dict(path.nodes[i+1]),
                    "edge": dict(path.relationships[i])
                })
            return steps

    async def find_cross_domain_bridges(
        self,
        domain_a: str,
        domain_b: str,
        top_k: int = 10
    ) -> List[Dict[str, Any]]:
        return []

    async def compute_metrics(self) -> Dict[str, Any]:
        return {"driver": "neo4j", "status": "active"}
