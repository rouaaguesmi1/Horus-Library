from typing import Dict, Any, List
from ..graph.base import BaseGraphEngine
from ..vector.retriever import HybridRetriever
from ..agents.discovery_engine import ConnectionDiscoveryEngine
from ..agents.pathfinder import ResearchPathfinder
from ..agents.contradiction_engine import ContradictionEngine
from ..ontology.nodes import Node, NodeType
from ..ontology.edges import Edge, EdgeType

class MCPToolRegistry:
    def __init__(self, graph_engine: BaseGraphEngine):
        self.graph = graph_engine
        self.retriever = HybridRetriever(graph_engine)
        self.discovery = ConnectionDiscoveryEngine(graph_engine)
        self.pathfinder = ResearchPathfinder(graph_engine)
        self.contradictions = ContradictionEngine(graph_engine)

    def get_tool_definitions(self) -> List[Dict[str, Any]]:
        return [
            {
                "name": "paper_search",
                "description": "Hybrid semantic and lexical search across scientific papers and concepts in the knowledge graph.",
                "inputSchema": {
                    "type": "object",
                    "properties": {
                        "query": {"type": "string", "description": "Search query or concept"},
                        "domain": {"type": "string", "description": "Optional research field filter"},
                        "limit": {"type": "integer", "default": 10}
                    },
                    "required": ["query"]
                }
            },
            {
                "name": "graph_neighborhood",
                "description": "Expands the graph neighborhood around a specific node ID.",
                "inputSchema": {
                    "type": "object",
                    "properties": {
                        "node_id": {"type": "string", "description": "Unique identifier of the root node"},
                        "radius": {"type": "integer", "default": 1}
                    },
                    "required": ["node_id"]
                }
            },
            {
                "name": "find_intellectual_path",
                "description": "Discovers the shortest conceptual or citation lineage between two nodes with transition explanations.",
                "inputSchema": {
                    "type": "object",
                    "properties": {
                        "source_id": {"type": "string", "description": "Starting node ID"},
                        "target_id": {"type": "string", "description": "Destination node ID"}
                    },
                    "required": ["source_id", "target_id"]
                }
            },
            {
                "name": "discover_hidden_connections",
                "description": "Discovers non-obvious cross-domain, mathematical, or cognitive analogies for a concept.",
                "inputSchema": {
                    "type": "object",
                    "properties": {
                        "node_id": {"type": "string", "description": "Source node ID to discover connections for"},
                        "target_domain": {"type": "string", "description": "Optional target domain"}
                    },
                    "required": ["node_id"]
                }
            },
            {
                "name": "contradiction_search",
                "description": "Identifies critiques, conflicting claims, and competing schools of thought for a node.",
                "inputSchema": {
                    "type": "object",
                    "properties": {
                        "node_id": {"type": "string", "description": "Node ID to analyze for contradictions"}
                    },
                    "required": ["node_id"]
                }
            },
            {
                "name": "cross_domain_bridges",
                "description": "Identifies intermediary nodes that act as intellectual bridges between two academic disciplines.",
                "inputSchema": {
                    "type": "object",
                    "properties": {
                        "domain_a": {"type": "string", "description": "First academic discipline"},
                        "domain_b": {"type": "string", "description": "Second academic discipline"}
                    },
                    "required": ["domain_a", "domain_b"]
                }
            }
        ]

    async def execute_tool(self, name: str, args: Dict[str, Any]) -> Dict[str, Any]:
        if name == "paper_search":
            results = await self.retriever.search(
                query=args.get("query", ""),
                domain_filter=args.get("domain"),
                limit=args.get("limit", 10)
            )
            return {"results": results}

        elif name == "graph_neighborhood":
            return await self.graph.get_neighborhood(
                node_id=args.get("node_id", ""),
                radius=args.get("radius", 1)
            )

        elif name == "find_intellectual_path":
            return await self.pathfinder.find_intellectual_path(
                source_id=args.get("source_id", ""),
                target_id=args.get("target_id", "")
            )

        elif name == "discover_hidden_connections":
            candidates = await self.discovery.discover_connections_for_node(
                node_id=args.get("node_id", ""),
                target_domain=args.get("target_domain")
            )
            return {"candidates": candidates}

        elif name == "contradiction_search":
            return await self.contradictions.get_contradictions_and_debates(
                node_id=args.get("node_id", "")
            )

        elif name == "cross_domain_bridges":
            bridges = await self.graph.find_cross_domain_bridges(
                domain_a=args.get("domain_a", ""),
                domain_b=args.get("domain_b", "")
            )
            return {"bridges": bridges}

        raise ValueError(f"Unknown MCP tool: {name}")
