export type EpistemicStatus = 'VERIFIED' | 'INFERRED' | 'HYPOTHESIS' | 'SPECULATION' | 'USER_DEFINED';

export type NodeType =
  | 'Paper'
  | 'Book'
  | 'Author'
  | 'Concept'
  | 'MathematicalConcept'
  | 'Theorem'
  | 'Equation'
  | 'Algorithm'
  | 'Model'
  | 'Architecture'
  | 'Method'
  | 'Field'
  | 'Subfield'
  | 'CognitiveConcept'
  | 'BiologicalConcept'
  | 'Note'
  | 'Question'
  | 'Hypothesis'
  | 'AgentDiscovery';

export type EdgeType =
  | 'CITES'
  | 'EXTENDS'
  | 'BUILDS_ON'
  | 'INSPIRED_BY'
  | 'CRITIQUES'
  | 'CONTRADICTS'
  | 'SUPPORTS'
  | 'INTRODUCES'
  | 'FORMALIZES'
  | 'USES'
  | 'MATHEMATICAL_BASIS'
  | 'COGNITIVE_ANALOGY'
  | 'BIOLOGICAL_INSPIRATION'
  | 'ALGORITHMIC_RELATION'
  | 'CONCEPTUAL_RELATION'
  | 'TEMPORALLY_PRECEDES'
  | 'REDISCOVERS'
  | 'BRIDGES'
  | 'RELATED_TO'
  | 'AUTHORED_BY'
  | 'HYPOTHESIZES';

export interface GraphNode {
  id: string;
  type: NodeType;
  name: string;
  description: string;
  temporal_anchor?: number;
  domain: string;
  subfields: string[];
  epistemic_status: EpistemicStatus;
  confidence: number;
  metadata?: Record<string, any>;
  pagerank?: number;
  centrality?: number;
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  relation: EdgeType;
  epistemic_status: EpistemicStatus;
  confidence: number;
  weight?: number;
  reasoning?: string;
  temporal_validity?: number;
  human_verified?: boolean;
}

export interface GraphData {
  nodes: GraphNode[];
  edges: GraphEdge[];
  metrics?: {
    total_nodes: number;
    total_edges: number;
    pagerank_computed?: boolean;
  };
}

export interface PathfinderStep {
  hop: number;
  from_node: GraphNode;
  to_node: GraphNode;
  edge?: GraphEdge;
  transition_explanation: string;
}

export interface PathfinderResult {
  success: boolean;
  message?: string;
  error?: string;
  source?: GraphNode;
  target?: GraphNode;
  total_hops?: number;
  trajectory_summary?: string;
  steps?: PathfinderStep[];
}

export interface CrossDomainBridge {
  bridge_node: GraphNode;
  connected_domain_a: string[];
  connected_domain_b: string[];
  bridge_strength: number;
}

export interface CandidateConnection {
  source_node: GraphNode;
  target_node: GraphNode;
  relation_type: EdgeType;
  epistemic_status: EpistemicStatus;
  confidence: number;
  evidence: string;
  reasoning: string;
  historical_context: string;
  mathematical_similarity: string;
  differences: string;
  sources: string[];
}

export interface TimelinePeriod {
  name: string;
  start: number;
  end: number;
  description: string;
}

export interface TimelineData {
  start_year: number;
  end_year: number;
  total_events: number;
  decades: Record<string, GraphNode[]>;
  periods: TimelinePeriod[];
  chronological_stream: GraphNode[];
}

export interface UserNote {
  id: string;
  title: string;
  content: string;
  is_ai_generated: boolean;
  linked_entities: string[];
  tags: string[];
  backlinks?: { id: string; title: string }[];
  created_at?: string;
  updated_at?: string;
}

export interface AgentEvent {
  run_id: string;
  timestamp: string;
  stage: 'PLAN' | 'SEARCH' | 'RETRIEVE' | 'GRAPH_QUERY' | 'CROSS_DOMAIN_SEARCH' | 'GENERATE_CANDIDATE_CONNECTIONS' | 'VERIFY' | 'EXPLAIN';
  message: string;
  payload?: Record<string, any>;
}

export interface HarvestEvent {
  timestamp: string;
  stage: 'CONNECT' | 'RETRIEVE' | 'INGEST' | 'DEDUPLICATE' | 'CONCEPT' | 'CITE' | 'COMPLETE' | 'ERROR';
  message: string;
  payload?: Record<string, any>;
}

export interface HarvesterStatus {
  is_continuous_running: boolean;
  total_harvested_count: number;
  total_crawled_citations: number;
  last_harvest_time: string | null;
  recent_activity_log: Array<{
    action: string;
    topic: string;
    domain: string;
    papers_added: number;
    timestamp: string;
  }>;
}

