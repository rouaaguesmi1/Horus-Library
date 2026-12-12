import asyncio
import json
from typing import List, Optional, Dict, Any

from .base import BaseGraphEngine
from ..ontology.nodes import Node, NodeType
from ..ontology.edges import Edge, EdgeType
from ..core.config import settings

# Neo4j properties must be primitives or arrays of primitives, so nested
# structures are stored as JSON strings and decoded again on read.
_NODE_JSON_FIELDS = {"metadata", "provenance"}
_EDGE_JSON_FIELDS = {"metadata", "evidence"}


def _encode(model_dump: Dict[str, Any], json_fields: set) -> Dict[str, Any]:
    props = {}
    for key, value in model_dump.items():
        if value is None:
            continue
        if key in json_fields:
            props[key] = json.dumps(value, default=str)
        else:
            props[key] = value
    return props


def _decode(props: Dict[str, Any], json_fields: set) -> Dict[str, Any]:
    data = dict(props)
    for key in json_fields:
        if isinstance(data.get(key), str):
            try:
                data[key] = json.loads(data[key])
            except json.JSONDecodeError:
                data[key] = None
    return data


def _to_node(props: Dict[str, Any]) -> Node:
    return Node(**_decode(props, _NODE_JSON_FIELDS))


def _to_edge(props: Dict[str, Any]) -> Edge:
    return Edge(**_decode(props, _EDGE_JSON_FIELDS))


class Neo4jGraphEngine(BaseGraphEngine):
    """
    Neo4j implementation over the Bolt protocol.

    Every node carries the shared ``:Entity`` label (indexed on ``id``) plus its
    ontology type label; every relationship is typed by its EdgeType. The sync driver
    runs in a worker thread so it never blocks the event loop. The constructor verifies
    connectivity and raises if Neo4j is unreachable, which lets the engine factory fall
    back to the embedded engine.
    """

    def __init__(self, uri: Optional[str] = None, auth: Optional[tuple] = None):
        from neo4j import GraphDatabase

        self.uri = uri or settings.NEO4J_URI
        self.auth = auth or (settings.NEO4J_USERNAME, settings.NEO4J_PASSWORD)
        self.driver = GraphDatabase.driver(self.uri, auth=self.auth)
        self.driver.verify_connectivity()
        self._run_sync("CREATE INDEX entity_id IF NOT EXISTS FOR (n:Entity) ON (n.id)")

    def _run_sync(self, cypher: str, **params) -> List[Any]:
        with self.driver.session() as session:
            return list(session.run(cypher, **params))

    async def _run(self, cypher: str, **params) -> List[Any]:
        return await asyncio.to_thread(self._run_sync, cypher, **params)

    # ─── Nodes ────────────────────────────────────────────────────────────────

    async def add_node(self, node: Node) -> Node:
        props = _encode(node.model_dump(mode="json"), _NODE_JSON_FIELDS)
        await self._run(
            f"MERGE (n:Entity {{id: $id}}) SET n:`{node.type.value}`, n += $props",
            id=node.id, props=props,
        )
        return node

    async def get_node(self, node_id: str) -> Optional[Node]:
        records = await self._run("MATCH (n:Entity {id: $id}) RETURN n", id=node_id)
        return _to_node(dict(records[0]["n"])) if records else None

    async def delete_node(self, node_id: str) -> bool:
        records = await self._run(
            "MATCH (n:Entity {id: $id}) DETACH DELETE n RETURN count(n) AS c", id=node_id
        )
        return bool(records and records[0]["c"])

    async def list_nodes(
        self,
        node_type: Optional[NodeType] = None,
        domain: Optional[str] = None,
        year_min: Optional[int] = None,
        year_max: Optional[int] = None,
        limit: int = 100,
        offset: int = 0
    ) -> List[Node]:
        clauses = []
        if node_type:
            clauses.append("n.type = $node_type")
        if domain:
            clauses.append("toLower(n.domain) CONTAINS toLower($domain)")
        if year_min is not None:
            clauses.append("n.temporal_anchor >= $year_min")
        if year_max is not None:
            clauses.append("n.temporal_anchor <= $year_max")
        where = f"WHERE {' AND '.join(clauses)}" if clauses else ""
        records = await self._run(
            f"MATCH (n:Entity) {where} RETURN n ORDER BY n.id SKIP $offset LIMIT $limit",
            node_type=node_type.value if node_type else None, domain=domain,
            year_min=year_min, year_max=year_max, offset=offset, limit=limit,
        )
        return [_to_node(dict(r["n"])) for r in records]

    # ─── Edges ────────────────────────────────────────────────────────────────

    async def add_edge(self, edge: Edge) -> Edge:
        props = _encode(edge.model_dump(mode="json"), _EDGE_JSON_FIELDS)
        # Remove any previous version first so a re-typed or re-pointed edge does not linger
        await self._run("MATCH ()-[r {id: $id}]->() DELETE r", id=edge.id)
        await self._run(
            f"""
            MERGE (a:Entity {{id: $source}})
            MERGE (b:Entity {{id: $target}})
            CREATE (a)-[r:`{edge.relation.value}`]->(b)
            SET r = $props
            """,
            source=edge.source, target=edge.target, props=props,
        )
        return edge

    async def get_edge(self, edge_id: str) -> Optional[Edge]:
        records = await self._run("MATCH ()-[r {id: $id}]->() RETURN r", id=edge_id)
        return _to_edge(dict(records[0]["r"])) if records else None

    async def delete_edge(self, edge_id: str) -> bool:
        records = await self._run(
            "MATCH ()-[r {id: $id}]->() DELETE r RETURN count(r) AS c", id=edge_id
        )
        return bool(records and records[0]["c"])

    async def list_edges(
        self,
        source_id: Optional[str] = None,
        target_id: Optional[str] = None,
        relation_type: Optional[EdgeType] = None,
        limit: Optional[int] = 200
    ) -> List[Edge]:
        rel_label = f":`{relation_type.value}`" if relation_type else ""
        clauses = []
        if source_id:
            clauses.append("s.id = $source_id")
        if target_id:
            clauses.append("t.id = $target_id")
        where = f"WHERE {' AND '.join(clauses)}" if clauses else ""
        limit_clause = "LIMIT $limit" if limit is not None else ""
        records = await self._run(
            f"MATCH (s:Entity)-[r{rel_label}]->(t:Entity) {where} RETURN r {limit_clause}",
            source_id=source_id, target_id=target_id, limit=limit,
        )
        return [_to_edge(dict(r["r"])) for r in records]

    # ─── Traversal ────────────────────────────────────────────────────────────

    async def get_neighborhood(
        self,
        node_id: str,
        radius: int = 1,
        allowed_relations: Optional[List[EdgeType]] = None
    ) -> Dict[str, Any]:
        radius = max(1, min(int(radius), 4))
        records = await self._run(
            f"""
            MATCH (root:Entity {{id: $id}})
            OPTIONAL MATCH path = (root)-[*1..{radius}]-(:Entity)
            RETURN root, nodes(path) AS nodes, relationships(path) AS rels
            """,
            id=node_id,
        )
        if not records:
            return {"root_id": node_id, "nodes": [], "edges": []}

        allowed = {r.value for r in allowed_relations} if allowed_relations else None
        nodes: Dict[str, Any] = {node_id: _to_node(dict(records[0]["root"])).model_dump(mode="json")}
        edges: Dict[str, Any] = {}
        for rec in records:
            for n in rec["nodes"] or []:
                nodes.setdefault(n["id"], _to_node(dict(n)).model_dump(mode="json"))
            for r in rec["rels"] or []:
                if allowed is None or r.type in allowed:
                    edges.setdefault(r["id"], _to_edge(dict(r)).model_dump(mode="json"))
        return {"root_id": node_id, "nodes": list(nodes.values()), "edges": list(edges.values())}

    async def find_shortest_path(
        self,
        source_id: str,
        target_id: str,
        max_depth: int = 6
    ) -> Optional[List[Dict[str, Any]]]:
        max_depth = max(1, min(int(max_depth), 10))
        records = await self._run(
            f"""
            MATCH (a:Entity {{id: $source}}), (b:Entity {{id: $target}}),
                  p = shortestPath((a)-[*..{max_depth}]-(b))
            WHERE all(r IN relationships(p) WHERE coalesce(r.confidence, 1.0) > 0.05)
            RETURN p
            """,
            source=source_id, target=target_id,
        )
        if not records:
            return None
        path = records[0]["p"]
        return [
            {
                "from_node": _to_node(dict(path.nodes[i])),
                "to_node": _to_node(dict(path.nodes[i + 1])),
                "edge": _to_edge(dict(path.relationships[i])),
            }
            for i in range(len(path.relationships))
        ]

    async def find_cross_domain_bridges(
        self,
        domain_a: str,
        domain_b: str,
        top_k: int = 10
    ) -> List[Dict[str, Any]]:
        records = await self._run(
            """
            MATCH (n:Entity)--(a:Entity), (n)--(b:Entity)
            WHERE toLower(a.domain) CONTAINS toLower($da) AND toLower(b.domain) CONTAINS toLower($db)
            WITH n, collect(DISTINCT a.name) AS linked_a, collect(DISTINCT b.name) AS linked_b
            RETURN n, linked_a, linked_b, size(linked_a) + size(linked_b) AS strength
            ORDER BY strength DESC LIMIT $k
            """,
            da=domain_a, db=domain_b, k=top_k,
        )
        return [
            {
                "bridge_node": _to_node(dict(r["n"])).model_dump(mode="json"),
                "connected_domain_a": r["linked_a"],
                "connected_domain_b": r["linked_b"],
                "bridge_strength": r["strength"],
                "evidence_type": "GRAPH_TOPOLOGY",
            }
            for r in records
        ]

    async def compute_metrics(self) -> Dict[str, Any]:
        records = await self._run(
            "MATCH (n:Entity) WITH count(n) AS nodes "
            "OPTIONAL MATCH ()-[r]->() RETURN nodes, count(r) AS edges"
        )
        rec = records[0] if records else {"nodes": 0, "edges": 0}
        return {"total_nodes": rec["nodes"], "total_edges": rec["edges"], "pagerank_computed": False, "driver": "neo4j"}
