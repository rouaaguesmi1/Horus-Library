import {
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
  HarvesterStatus
} from './types';

const API_BASE = '/api';

export const api = {
  async getHealth() {
    const res = await fetch(`${API_BASE}/health`);
    return res.json();
  },

  async getGraph(params?: { domain?: string; node_type?: string; year_min?: number; year_max?: number; limit?: number }): Promise<GraphData> {
    const query = new URLSearchParams();
    if (params?.domain) query.set('domain', params.domain);
    if (params?.node_type) query.set('node_type', params.node_type);
    if (params?.year_min) query.set('year_min', params.year_min.toString());
    if (params?.year_max) query.set('year_max', params.year_max.toString());
    if (params?.limit) query.set('limit', params.limit.toString());

    const res = await fetch(`${API_BASE}/graph?${query.toString()}`);
    return res.json();
  },

  async createCustomNode(node: { name: string; type?: string; domain?: string; description?: string; temporal_anchor?: number; subfields?: string[] }): Promise<{ status: string; node: GraphNode }> {
    const res = await fetch(`${API_BASE}/graph/nodes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(node)
    });
    return res.json();
  },

  async getNeighborhood(nodeId: string, radius: number = 1): Promise<{ root_id: string; nodes: GraphNode[]; edges: GraphEdge[] }> {
    const res = await fetch(`${API_BASE}/graph/neighborhood/${encodeURIComponent(nodeId)}?radius=${radius}`);
    return res.json();
  },

  async searchHybrid(query: string, domain?: string): Promise<{ results: Array<{ node: GraphNode; score: number; match_reason: string }> }> {
    const res = await fetch(`${API_BASE}/papers/search`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query, domain })
    });
    return res.json();
  },

  async ingestPaper(identifierOrQuery: string, sourceType: string = 'arxiv', domain: string = 'Deep Learning') {
    const res = await fetch(`${API_BASE}/papers/ingest`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier_or_query: identifierOrQuery, source_type: sourceType, domain })
    });
    return res.json();
  },

  async uploadPdf(file: File) {
    const formData = new FormData();
    formData.append('file', file);
    const res = await fetch(`${API_BASE}/papers/upload-pdf`, {
      method: 'POST',
      body: formData
    });
    return res.json();
  },

  async findIntellectualPath(sourceId: string, targetId: string): Promise<PathfinderResult> {
    const res = await fetch(`${API_BASE}/graph/path`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ source_id: sourceId, target_id: targetId })
    });
    return res.json();
  },

  async findCrossDomainBridges(domainA: string, domainB: string): Promise<{ domain_a: string; domain_b: string; bridges: CrossDomainBridge[] }> {
    const res = await fetch(`${API_BASE}/graph/bridges`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ domain_a: domainA, domain_b: domainB })
    });
    return res.json();
  },

  async discoverConnections(nodeId: string, targetDomain?: string, minConfidence: number = 0.5): Promise<{ candidates: CandidateConnection[] }> {
    const query = new URLSearchParams({ min_confidence: minConfidence.toString() });
    if (targetDomain) query.set('target_domain', targetDomain);

    const res = await fetch(`${API_BASE}/connections/discover?node_id=${encodeURIComponent(nodeId)}&${query.toString()}`);
    return res.json();
  },

  async getContradictions(nodeId: string) {
    const res = await fetch(`${API_BASE}/connections/contradictions?node_id=${encodeURIComponent(nodeId)}`);
    return res.json();
  },

  async submitFeedback(edgeId: string, action: 'ACCEPT' | 'REJECT' | 'ADJUST_CONFIDENCE', adjustedConfidence?: number, notes?: string) {
    const res = await fetch(`${API_BASE}/connections/feedback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        edge_id: edgeId,
        action,
        adjusted_confidence: adjustedConfidence,
        user_notes: notes
      })
    });
    return res.json();
  },

  async getTimeline(startYear?: number, endYear?: number, domain?: string): Promise<TimelineData> {
    const query = new URLSearchParams();
    if (startYear) query.set('start_year', startYear.toString());
    if (endYear) query.set('end_year', endYear.toString());
    if (domain) query.set('domain', domain);

    const res = await fetch(`${API_BASE}/timeline?${query.toString()}`);
    return res.json();
  },

  async getNotes(): Promise<{ notes: UserNote[] }> {
    const res = await fetch(`${API_BASE}/notes`);
    return res.json();
  },

  async getNote(noteId: string): Promise<UserNote> {
    const res = await fetch(`${API_BASE}/notes/${noteId}`);
    return res.json();
  },

  async createNote(title: string, content: string, tags: string[] = []): Promise<{ status: string; note: UserNote }> {
    const res = await fetch(`${API_BASE}/notes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title, content, tags })
    });
    return res.json();
  },

  async deleteNote(noteId: string) {
    const res = await fetch(`${API_BASE}/notes/${noteId}`, { method: 'DELETE' });
    return res.json();
  },

  async getProfile() {
    const res = await fetch(`${API_BASE}/profile`);
    return res.json();
  },

  streamAgentInvestigation(query: string, domain?: string, onEvent?: (event: AgentEvent) => void, onError?: (err: any) => void): () => void {
    const queryParams = new URLSearchParams({ query });
    if (domain) queryParams.set('domain', domain);

    const eventSource = new EventSource(`${API_BASE}/agent/stream?${queryParams.toString()}`);

    eventSource.onmessage = (e) => {
      try {
        const parsed = JSON.parse(e.data) as AgentEvent;
        if (onEvent) onEvent(parsed);
      } catch (err) {
        console.error('Failed to parse SSE event:', err);
      }
    };

    eventSource.onerror = (err) => {
      if (onError) onError(err);
      eventSource.close();
    };

    return () => {
      eventSource.close();
    };
  },

  // ─── Harvester API ────────────────────────────────────────────────────────

  async getHarvesterStatus(): Promise<HarvesterStatus> {
    const res = await fetch(`${API_BASE}/harvester/status`);
    return res.json();
  },

  async harvestTopic(params: {
    topic: string;
    domain?: string;
    max_papers?: number;
    source?: string;
    crawl_citations?: boolean;
  }) {
    const res = await fetch(`${API_BASE}/harvester/harvest-topic`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        topic: params.topic,
        domain: params.domain ?? 'Deep Learning',
        max_papers: params.max_papers ?? 8,
        source: params.source ?? 'all',
        crawl_citations: params.crawl_citations ?? true,
      })
    });
    return res.json();
  },

  async crawlCitations(paperId: string, maxDepth: number = 1) {
    const res = await fetch(`${API_BASE}/harvester/crawl-citations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ paper_id: paperId, max_depth: maxDepth })
    });
    return res.json();
  },

  async startContinuousHarvester(intervalSeconds: number = 60) {
    const res = await fetch(`${API_BASE}/harvester/continuous/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ interval_seconds: intervalSeconds })
    });
    return res.json();
  },

  async stopContinuousHarvester() {
    const res = await fetch(`${API_BASE}/harvester/continuous/stop`, { method: 'POST' });
    return res.json();
  },

  streamHarvest(
    topic: string,
    domain: string = 'Deep Learning',
    maxPapers: number = 8,
    onEvent?: (event: HarvestEvent) => void,
    onError?: (err: any) => void
  ): () => void {
    const params = new URLSearchParams({
      topic,
      domain,
      max_papers: maxPapers.toString()
    });

    const eventSource = new EventSource(`${API_BASE}/harvester/stream?${params.toString()}`);

    eventSource.onmessage = (e) => {
      try {
        const parsed = JSON.parse(e.data) as HarvestEvent;
        if (onEvent) onEvent(parsed);
        if (parsed.stage === 'COMPLETE' || parsed.stage === 'ERROR') {
          eventSource.close();
        }
      } catch (err) {
        console.error('Failed to parse harvest SSE event:', err);
      }
    };

    eventSource.onerror = (err) => {
      if (onError) onError(err);
      eventSource.close();
    };

    return () => eventSource.close();
  }
};
