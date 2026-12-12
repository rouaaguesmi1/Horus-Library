export type EpistemicStatus = 'VERIFIED' | 'INFERRED' | 'HYPOTHESIS' | 'SPECULATION' | 'USER_DEFINED';

export type NodeType =
  | 'Paper' | 'Book' | 'Patent' | 'Software' | 'Dataset' | 'Benchmark' | 'Citation' | 'Source'
  | 'Author' | 'Researcher' | 'Institution' | 'Organization' | 'SchoolOfThought' | 'ResearchProgram'
  | 'Concept' | 'MathematicalConcept' | 'Theorem' | 'Equation' | 'Algorithm' | 'Model' | 'Architecture'
  | 'Method' | 'Problem' | 'Claim' | 'Experiment' | 'Result' | 'Technology'
  | 'Field' | 'Subfield'
  | 'BiologicalConcept' | 'CognitiveConcept' | 'PhilosophicalConcept'
  | 'Event' | 'HistoricalPeriod'
  | 'Note' | 'Question' | 'Hypothesis' | 'AgentDiscovery' | 'Keyword' | 'Tag';

export type EdgeType =
  | 'CITES' | 'EXTENDS' | 'BUILDS_ON' | 'INSPIRED_BY' | 'REIMPLEMENTS' | 'CRITIQUES' | 'CONTRADICTS'
  | 'SUPPORTS' | 'INTRODUCES' | 'FORMALIZES' | 'GENERALIZES' | 'SPECIALIZES' | 'USES' | 'APPLIES'
  | 'DERIVES_FROM' | 'MATHEMATICAL_BASIS' | 'COGNITIVE_ANALOGY' | 'BIOLOGICAL_INSPIRATION'
  | 'ALGORITHMIC_RELATION' | 'CONCEPTUAL_RELATION' | 'TEMPORALLY_PRECEDES' | 'INDEPENDENTLY_DEVELOPED'
  | 'REDISCOVERS' | 'BRIDGES' | 'RELATED_TO' | 'AUTHORED_BY' | 'AFFILIATED_WITH' | 'TESTED_ON'
  | 'USES_DATASET' | 'USES_METHOD' | 'PROPOSES' | 'MEASURES' | 'EVALUATES' | 'IMPLEMENTS' | 'MENTIONS'
  | 'EXPLAINS' | 'HYPOTHESIZES';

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
  metadata?: Record<string, any>;
}

export interface GraphData {
  nodes: GraphNode[];
  edges: GraphEdge[];
  metrics?: {
    total_nodes: number;
    total_edges: number;
    pagerank_computed?: boolean;
  };
  truncated?: boolean;
}

export interface PathfinderStep {
  hop: number;
  from_node: GraphNode;
  to_node: GraphNode;
  edge?: GraphEdge | null;
  traversed_against_direction?: boolean;
  transition_explanation: string;
}

export interface PathfinderResult {
  success: boolean;
  message?: string;
  error?: string;
  source?: GraphNode;
  target?: GraphNode;
  total_hops?: number;
  path_confidence?: number;
  contains_unverified_links?: boolean;
  trajectory_summary?: string;
  steps?: PathfinderStep[];
  hypothesis?: {
    epistemic_status: EpistemicStatus;
    bridge_node: GraphNode;
    confidence: number;
    reasoning: string;
  } | null;
}

export interface CrossDomainBridge {
  bridge_node: GraphNode;
  connected_domain_a: string[];
  connected_domain_b: string[];
  bridge_strength: number;
  evidence_type?: 'GRAPH_TOPOLOGY' | 'TEXTUAL_MENTION';
}

export interface DialecticItem {
  entity: GraphNode;
  edge_id: string;
  relation: EdgeType;
  direction: 'outgoing' | 'incoming';
  confidence: number;
  reasoning: string;
  epistemic_status: EpistemicStatus;
}

export interface ContradictionReport {
  node: GraphNode;
  supporting_evidence: DialecticItem[];
  contradictions: DialecticItem[];
  critiques: DialecticItem[];
  known_limitations: string[];
  open_questions: string[];
  suggested_inquiries: string[];
  debate_intensity: 'HIGH' | 'MODERATE' | 'NONE_RECORDED';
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
  resolved_links?: Record<string, string | null> | null;
  tags: string[];
  backlinks?: { id: string; title: string }[];
  created_at?: string;
  updated_at?: string;
}

export interface AgentEvent {
  run_id: string;
  timestamp: string;
  stage:
    | 'PLAN' | 'SEARCH' | 'RETRIEVE' | 'ANALYZE' | 'GRAPH_QUERY' | 'CROSS_DOMAIN_SEARCH'
    | 'GENERATE_CANDIDATE_CONNECTIONS' | 'VERIFY' | 'SCORE_CONFIDENCE' | 'STORE' | 'EXPLAIN' | 'ERROR';
  message: string;
  payload?: Record<string, any>;
}

export interface HarvestEvent {
  timestamp: string;
  stage: 'CONNECT' | 'RETRIEVE' | 'INGEST' | 'DEDUPLICATE' | 'CONCEPT' | 'CITE' | 'COMPLETE' | 'ERROR';
  message: string;
  payload?: Record<string, any>;
}

export interface HarvestFilters {
  yearFrom?: number | null;
  yearTo?: number | null;
  minCitations?: number;
  openAccess?: boolean;
  author?: string;
  subject?: string;
  workType?: '' | 'article' | 'review' | 'preprint';
}

export interface HarvestTopic {
  topic: string;
  domain: string;
}

export interface HarvesterStatus {
  is_continuous_running: boolean;
  continuous_interval_seconds?: number | null;
  last_error?: string | null;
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

