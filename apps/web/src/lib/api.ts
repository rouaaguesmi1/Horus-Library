import {
  HarvestFilters,
  HarvestTopic,
  GraphData,
  GraphNode,
  GraphEdge,
  PathfinderResult,
  CrossDomainBridge,
  CandidateConnection,
  TimelineData,
  UserNote,
  AgentEvent,
  HarvestEvent,
  HarvesterStatus,
  ContradictionReport,
  EdgeType,
  EpistemicStatus
} from './types';

const API_BASE = '/api';

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** fetch + JSON with real error reporting (FastAPI puts the reason in `detail`). */
async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, init);
  } catch {
    throw new ApiError(0, 'Cannot reach the Horus API. Is the backend running on port 8000?');
  }
  const text = await res.text();
  let body: any = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = text;
  }
  if (!res.ok) {
    const detail = body?.detail;
    const message = typeof detail === 'string'
      ? detail
      : Array.isArray(detail)
        ? detail.map((d: any) => d.msg).join('; ')
        : `Request failed (${res.status})`;
    throw new ApiError(res.status, message);
  }
  return body as T;
}

const json = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body)
});

export const errorMessage = (e: unknown) => (e instanceof Error ? e.message : String(e));

function openStream<T extends { stage: string }>(
  url: string,
  terminalStages: string[],
  onEvent?: (event: T) => void,
  onError?: (err: string) => void
): () => void {
  const eventSource = new EventSource(url);
  let finished = false;

  eventSource.onmessage = (e) => {
    try {
      const parsed = JSON.parse(e.data) as T;
      onEvent?.(parsed);
      if (terminalStages.includes(parsed.stage)) {
        finished = true;
        // Close before the server ends the response; otherwise EventSource reconnects and reruns the job
        eventSource.close();
      }
    } catch (err) {
      console.error('Failed to parse SSE event:', err);
    }
  };

  eventSource.onerror = () => {
    eventSource.close();
    if (!finished) onError?.('The stream was interrupted. Check that the backend is running.');
  };

  return () => {
    finished = true;
    eventSource.close();
  };
}

export const api = {
  getHealth: () => request<{ status: string; graph_nodes: number; graph_edges: number; llm_provider: string | null }>('/health'),

  getGraph(params?: { domain?: string; node_type?: string; year_min?: number; year_max?: number; limit?: number }): Promise<GraphData> {
    const query = new URLSearchParams();
    if (params?.domain) query.set('domain', params.domain);
    if (params?.node_type) query.set('node_type', params.node_type);
    if (params?.year_min != null) query.set('year_min', params.year_min.toString());
    if (params?.year_max != null) query.set('year_max', params.year_max.toString());
    if (params?.limit) query.set('limit', params.limit.toString());
    return request<GraphData>(`/graph?${query.toString()}`);
  },

  getDomains: () => request<{ domains: { name: string; count: number }[] }>('/graph/domains'),

  getNode: (nodeId: string) => request<{ node: GraphNode }>(`/graph/nodes/${encodeURIComponent(nodeId)}`),

  createCustomNode: (node: { name: string; type?: string; domain?: string; description?: string; temporal_anchor?: number; subfields?: string[] }) =>
    request<{ status: string; node: GraphNode }>('/graph/nodes', json('POST', node)),

  getNeighborhood: (nodeId: string, radius: number = 1) =>
    request<{ root_id: string; nodes: GraphNode[]; edges: GraphEdge[] }>(`/graph/neighborhood/${encodeURIComponent(nodeId)}?radius=${radius}`),

  searchHybrid: (query: string, domain?: string) =>
    request<{ results: Array<{ node: GraphNode; score: number; match_reason: string }> }>('/papers/search', json('POST', { query, domain })),

  getPaper: (paperId: string) =>
    request<{ paper: GraphNode; connected_concepts: GraphNode[]; citations: GraphEdge[] }>(`/papers/${encodeURIComponent(paperId)}`),

  ingestPaper: (identifierOrQuery: string, sourceType: string = 'auto', domain: string = 'Deep Learning') =>
    request<{ status: 'ingested' | 'already_exists'; paper: GraphNode; message: string; edges_created?: number }>(
      '/papers/ingest', json('POST', { identifier_or_query: identifierOrQuery, source_type: sourceType, domain })
    ),

  uploadPdf(file: File, domain: string = 'Computer Science') {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('domain', domain);
    return request<{ status: string; paper: GraphNode; edges_created: number; equations: string[]; references_count: number }>(
      '/papers/upload-pdf', { method: 'POST', body: formData }
    );
  },

  findIntellectualPath: (sourceId: string, targetId: string, maxDepth: number = 7) =>
    request<PathfinderResult>('/graph/path', json('POST', { source_id: sourceId, target_id: targetId, max_depth: maxDepth })),

  findCrossDomainBridges: (domainA: string, domainB: string) =>
    request<{ domain_a: string; domain_b: string; bridges: CrossDomainBridge[] }>('/graph/bridges', json('POST', { domain_a: domainA, domain_b: domainB })),

  discoverConnections(nodeId: string, targetDomain?: string, minConfidence: number = 0.5): Promise<{ candidates: CandidateConnection[] }> {
    const query = new URLSearchParams({ node_id: nodeId, min_confidence: minConfidence.toString() });
    if (targetDomain) query.set('target_domain', targetDomain);
    return request(`/connections/discover?${query.toString()}`);
  },

  getContradictions: (nodeId: string) =>
    request<ContradictionReport>(`/connections/contradictions?node_id=${encodeURIComponent(nodeId)}`),

  submitFeedback: (edgeId: string, action: 'ACCEPT' | 'REJECT' | 'ADJUST_CONFIDENCE', adjustedConfidence?: number, notes?: string) =>
    request<{ status: string; updated_edge: GraphEdge }>('/connections/feedback', json('POST', {
      edge_id: edgeId,
      action,
      adjusted_confidence: adjustedConfidence,
      user_notes: notes
    })),

  createConnection: (edge: {
    source_id: string;
    target_id: string;
    relation: EdgeType;
    reasoning: string;
    confidence: number;
    epistemic_status?: EpistemicStatus;
    from_candidate?: boolean;
    evidence?: string;
  }) => request<{ status: string; edge: GraphEdge }>('/connections', json('POST', edge)),

  getTimeline(startYear?: number, endYear?: number, domain?: string): Promise<TimelineData> {
    const query = new URLSearchParams();
    if (startYear != null) query.set('start_year', startYear.toString());
    if (endYear != null) query.set('end_year', endYear.toString());
    if (domain) query.set('domain', domain);
    return request<TimelineData>(`/timeline?${query.toString()}`);
  },

  getNotes: () => request<{ notes: UserNote[] }>('/notes'),

  getNote: (noteId: string) => request<UserNote>(`/notes/${encodeURIComponent(noteId)}`),

  createNote: (title: string, content: string, tags: string[] = []) =>
    request<{ status: string; note: UserNote }>('/notes', json('POST', { title, content, tags })),

  updateNote: (noteId: string, changes: { title?: string; content?: string; tags?: string[] }) =>
    request<{ status: string; note: UserNote }>(`/notes/${encodeURIComponent(noteId)}`, json('PUT', changes)),

  deleteNote: (noteId: string) =>
    request<{ status: string }>(`/notes/${encodeURIComponent(noteId)}`, { method: 'DELETE' }),

  getProfile: () => request<any>('/profile'),

  getAgentStatus: () => request<{ llm_provider: string | null; llm_enabled: boolean }>('/agent/status'),

  streamAgentInvestigation(query: string, domain?: string, onEvent?: (event: AgentEvent) => void, onError?: (err: string) => void): () => void {
    const queryParams = new URLSearchParams({ query });
    if (domain) queryParams.set('domain', domain);
    return openStream<AgentEvent>(`${API_BASE}/agent/stream?${queryParams.toString()}`, ['EXPLAIN', 'ERROR'], onEvent, onError);
  },

  // ─── Harvester ─────────────────────────────────────────────────────────────

  getHarvesterStatus: () => request<HarvesterStatus>('/harvester/status'),

  harvestTopic: (params: { topic: string; domain?: string; max_papers?: number; source?: string; crawl_citations?: boolean; depth?: number }) =>
    request<any>('/harvester/harvest-topic', json('POST', {
      topic: params.topic,
      domain: params.domain ?? 'Deep Learning',
      max_papers: params.max_papers ?? 8,
      source: params.source ?? 'all',
      crawl_citations: params.crawl_citations ?? true,
      depth: params.depth ?? 1
    })),

  crawlCitations: (paperId: string, maxDepth: number = 1) =>
    request<{ paper_name: string; new_nodes_added: number; references_linked: number; citing_works_linked: number; total_citations_linked: number }>(
      '/harvester/crawl-citations', json('POST', { paper_id: paperId, max_depth: maxDepth })
    ),

  startContinuousHarvester: (intervalSeconds: number = 60) =>
    request<{ status: string }>('/harvester/continuous/start', json('POST', { interval_seconds: intervalSeconds })),

  stopContinuousHarvester: () => request<{ status: string }>('/harvester/continuous/stop', { method: 'POST' }),

  getHarvestTopics: () => request<{ topics: HarvestTopic[] }>('/harvester/topics'),

  setHarvestTopics: (topics: HarvestTopic[]) =>
    request<{ topics: HarvestTopic[] }>('/harvester/topics', json('PUT', { topics })),

  resetHarvestTopics: () => request<{ topics: HarvestTopic[] }>('/harvester/topics/reset', { method: 'POST' }),

  streamHarvest(
    options: { topic: string; domain?: string; maxPapers?: number; source?: string; crawlCitations?: boolean; filters?: HarvestFilters },
    onEvent?: (event: HarvestEvent) => void,
    onError?: (err: string) => void
  ): () => void {
    const params = new URLSearchParams({
      topic: options.topic,
      domain: options.domain ?? 'Deep Learning',
      max_papers: String(options.maxPapers ?? 8),
      source: options.source ?? 'all',
      crawl_citations: String(options.crawlCitations ?? false)
    });
    // Only filters that are set are sent, so an empty refinement changes nothing
    const f = options.filters || {};
    if (f.yearFrom) params.set('year_from', String(f.yearFrom));
    if (f.yearTo) params.set('year_to', String(f.yearTo));
    if (f.minCitations) params.set('min_citations', String(f.minCitations));
    if (f.openAccess) params.set('open_access', 'true');
    if (f.author?.trim()) params.set('author', f.author.trim());
    if (f.subject?.trim()) params.set('subject', f.subject.trim());
    if (f.workType) params.set('work_type', f.workType);
    return openStream<HarvestEvent>(`${API_BASE}/harvester/stream?${params.toString()}`, ['COMPLETE', 'ERROR'], onEvent, onError);
  }
};
