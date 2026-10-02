import { useState, useEffect, useRef, useCallback } from 'react';
import { api } from '../../lib/api';
import { HarvestEvent, HarvesterStatus, GraphNode } from '../../lib/types';

const DOMAINS = [
  'Deep Learning', 'Reinforcement Learning', 'Neuroscience', 'Information Theory',
  'Mathematics', 'Cybernetics', 'AI Agents', 'Neurosymbolic AI',
  'AI Safety & Interpretability', 'Statistics', 'Control Theory',
  'Philosophy of Mind', 'Cognitive Science', 'Computer Science',
];

const SOURCES = [
  { value: 'all', label: 'All Sources (OpenAlex + arXiv)' },
  { value: 'openalex', label: 'OpenAlex only (250M+ works)' },
  { value: 'arxiv', label: 'arXiv only (preprints)' },
];

const STAGE_COLORS: Record<string, string> = {
  CONNECT: 'text-blue-400',
  RETRIEVE: 'text-cyan-400',
  INGEST: 'text-green-400',
  DEDUPLICATE: 'text-yellow-400',
  CONCEPT: 'text-purple-400',
  CITE: 'text-orange-400',
  COMPLETE: 'text-emerald-400',
  ERROR: 'text-red-400',
};

const STAGE_ICONS: Record<string, string> = {
  CONNECT: '🔌',
  RETRIEVE: '🔍',
  INGEST: '⬇️',
  DEDUPLICATE: '♻️',
  CONCEPT: '💡',
  CITE: '🔗',
  COMPLETE: '✅',
  ERROR: '❌',
};

interface Props {
  selectedNode?: GraphNode | null;
  onGraphUpdated?: () => void;
}

export default function HarvesterPanel({ selectedNode, onGraphUpdated }: Props) {
  const [topic, setTopic] = useState('transformer attention mechanisms');
  const [domain, setDomain] = useState('Deep Learning');
  const [source, setSource] = useState('all');
  const [maxPapers, setMaxPapers] = useState(8);
  const [crawlCitations, setCrawlCitations] = useState(true);

  const [isStreaming, setIsStreaming] = useState(false);
  const [events, setEvents] = useState<HarvestEvent[]>([]);
  const [status, setStatus] = useState<HarvesterStatus | null>(null);
  const [isCrawling, setIsCrawling] = useState(false);
  const [crawlResult, setCrawlResult] = useState<any>(null);
  const [continuousInterval, setContinuousInterval] = useState(60);

  const stopStreamRef = useRef<(() => void) | null>(null);
  const logEndRef = useRef<HTMLDivElement>(null);

  const fetchStatus = useCallback(async () => {
    try {
      const s = await api.getHarvesterStatus();
      setStatus(s);
    } catch {
      // backend might not be ready yet
    }
  }, []);

  useEffect(() => {
    fetchStatus();
    const interval = setInterval(fetchStatus, 5000);
    return () => clearInterval(interval);
  }, [fetchStatus]);

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [events]);

  const startHarvest = () => {
    if (isStreaming) {
      stopStreamRef.current?.();
      stopStreamRef.current = null;
      setIsStreaming(false);
      return;
    }

    setEvents([]);
    setIsStreaming(true);

    const stop = api.streamHarvest(
      topic,
      domain,
      maxPapers,
      (evt) => {
        setEvents(prev => [...prev, evt]);
        if (evt.stage === 'COMPLETE' || evt.stage === 'ERROR') {
          setIsStreaming(false);
          fetchStatus();
          onGraphUpdated?.();
        }
      },
      () => {
        setIsStreaming(false);
      }
    );
    stopStreamRef.current = stop;
  };

  const toggleContinuous = async () => {
    if (!status) return;
    if (status.is_continuous_running) {
      await api.stopContinuousHarvester();
    } else {
      await api.startContinuousHarvester(continuousInterval);
    }
    await fetchStatus();
  };

  const crawlSelectedNode = async () => {
    if (!selectedNode) return;
    setIsCrawling(true);
    setCrawlResult(null);
    try {
      const result = await api.crawlCitations(selectedNode.id, 1);
      setCrawlResult(result);
      fetchStatus();
      onGraphUpdated?.();
    } finally {
      setIsCrawling(false);
    }
  };

  const isContinuous = status?.is_continuous_running ?? false;

  return (
    <div className="flex flex-col h-full bg-gray-950 text-gray-100 overflow-hidden">

      {/* Header */}
      <div className="px-4 pt-4 pb-3 border-b border-gray-800">
        <div className="flex items-center gap-2 mb-1">
          <span className="text-xl">🌐</span>
          <h2 className="text-base font-bold text-white">Infinite Harvester</h2>
          {isContinuous && (
            <span className="ml-auto text-xs bg-green-900/60 text-green-400 border border-green-700 rounded-full px-2 py-0.5 animate-pulse">
              ● Autonomous
            </span>
          )}
        </div>
        <p className="text-xs text-gray-500">Connects to OpenAlex, arXiv, Semantic Scholar. Grows the graph endlessly.</p>
      </div>

      <div className="flex-1 overflow-y-auto">

        {/* ── Live Counters ── */}
        {status && (
          <div className="grid grid-cols-3 gap-2 px-4 py-3 border-b border-gray-800">
            <div className="bg-gray-900 rounded-lg p-3 text-center">
              <div className="text-2xl font-mono font-bold text-cyan-400">{status.total_harvested_count}</div>
              <div className="text-xs text-gray-500 mt-0.5">Papers Harvested</div>
            </div>
            <div className="bg-gray-900 rounded-lg p-3 text-center">
              <div className="text-2xl font-mono font-bold text-purple-400">{status.total_crawled_citations}</div>
              <div className="text-xs text-gray-500 mt-0.5">Citations Crawled</div>
            </div>
            <div className="bg-gray-900 rounded-lg p-3 text-center">
              <div className={`text-2xl font-mono font-bold ${isContinuous ? 'text-green-400' : 'text-gray-600'}`}>
                {isContinuous ? 'ON' : 'OFF'}
              </div>
              <div className="text-xs text-gray-500 mt-0.5">Autonomous</div>
            </div>
          </div>
        )}

        {/* ── Topic Harvest Form ── */}
        <div className="px-4 py-3 border-b border-gray-800 space-y-3">
          <div className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">
            Topic Harvest
          </div>

          <div>
            <label className="text-xs text-gray-400 mb-1 block">Research Topic / Query</label>
            <input
              className="w-full bg-gray-900 border border-gray-700 rounded-md px-3 py-2 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-cyan-500 transition-colors"
              value={topic}
              onChange={e => setTopic(e.target.value)}
              placeholder="e.g. transformer attention mechanisms"
              onKeyDown={e => e.key === 'Enter' && !isStreaming && startHarvest()}
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs text-gray-400 mb-1 block">Domain</label>
              <select
                className="w-full bg-gray-900 border border-gray-700 rounded-md px-2 py-2 text-sm text-white focus:outline-none focus:border-cyan-500"
                value={domain}
                onChange={e => setDomain(e.target.value)}
              >
                {DOMAINS.map(d => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs text-gray-400 mb-1 block">Source</label>
              <select
                className="w-full bg-gray-900 border border-gray-700 rounded-md px-2 py-2 text-sm text-white focus:outline-none focus:border-cyan-500"
                value={source}
                onChange={e => setSource(e.target.value)}
              >
                {SOURCES.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 items-end">
            <div>
              <label className="text-xs text-gray-400 mb-1 block">Max Papers: <span className="text-cyan-400">{maxPapers}</span></label>
              <input
                type="range" min={2} max={20} value={maxPapers}
                onChange={e => setMaxPapers(+e.target.value)}
                className="w-full accent-cyan-500"
              />
            </div>
            <label className="flex items-center gap-2 text-sm text-gray-300 cursor-pointer pb-1">
              <input
                type="checkbox"
                checked={crawlCitations}
                onChange={e => setCrawlCitations(e.target.checked)}
                className="w-4 h-4 accent-purple-500"
              />
              Crawl citations
            </label>
          </div>

          <button
            onClick={startHarvest}
            className={`w-full py-2.5 rounded-lg text-sm font-semibold transition-all ${
              isStreaming
                ? 'bg-red-900/50 border border-red-700 text-red-400 hover:bg-red-900'
                : 'bg-cyan-900/50 border border-cyan-700 text-cyan-300 hover:bg-cyan-800/50'
            }`}
          >
            {isStreaming ? '⏹ Stop Harvesting' : '▶ Harvest Now'}
          </button>
        </div>

        {/* ── Live SSE Stream Log ── */}
        {events.length > 0 && (
          <div className="px-4 py-3 border-b border-gray-800">
            <div className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">
              Live Ingestion Stream
            </div>
            <div className="bg-gray-900/80 rounded-lg border border-gray-800 p-2 max-h-56 overflow-y-auto font-mono text-xs space-y-1">
              {events.map((evt, i) => (
                <div key={i} className="flex gap-2">
                  <span className="text-gray-600 select-none">
                    {new Date(evt.timestamp).toLocaleTimeString()}
                  </span>
                  <span className="select-none">{STAGE_ICONS[evt.stage] ?? '•'}</span>
                  <span className={STAGE_COLORS[evt.stage] ?? 'text-gray-300'}>
                    {evt.message}
                  </span>
                  {evt.payload?.paper && (
                    <span className="text-gray-600 truncate">
                      — {evt.payload.paper.domain}
                    </span>
                  )}
                </div>
              ))}
              <div ref={logEndRef} />
            </div>
            {events.find(e => e.stage === 'COMPLETE') && (
              <div className="mt-2 text-xs text-emerald-400 bg-emerald-900/20 border border-emerald-800 rounded px-3 py-1.5">
                ✓ Harvest complete — {events.find(e => e.stage === 'COMPLETE')?.payload?.total_ingested ?? 0} new papers added to knowledge graph
              </div>
            )}
          </div>
        )}

        {/* ── Autonomous Continuous Harvester ── */}
        <div className="px-4 py-3 border-b border-gray-800 space-y-3">
          <div className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
            Autonomous Background Harvester
          </div>
          <p className="text-xs text-gray-500">
            Cycles through 12 curated taxonomy topics autonomously, harvesting papers and
            crawling citations forever — even when you're away.
          </p>
          <div className="flex gap-2 items-center">
            <label className="text-xs text-gray-400 whitespace-nowrap">Interval (s):</label>
            <input
              type="number" min={30} max={600} value={continuousInterval}
              onChange={e => setContinuousInterval(+e.target.value)}
              className="w-20 bg-gray-900 border border-gray-700 rounded px-2 py-1 text-sm text-white focus:outline-none focus:border-purple-500"
            />
          </div>
          <button
            onClick={toggleContinuous}
            className={`w-full py-2.5 rounded-lg text-sm font-semibold border transition-all ${
              isContinuous
                ? 'bg-green-900/40 border-green-700 text-green-300 hover:bg-red-900/30 hover:border-red-700 hover:text-red-300'
                : 'bg-purple-900/30 border-purple-700 text-purple-300 hover:bg-purple-800/40'
            }`}
          >
            {isContinuous ? '⏹ Stop Autonomous Harvester' : '🤖 Start Autonomous Harvester'}
          </button>

          {/* Recent activity log */}
          {status && status.recent_activity_log.length > 0 && (
            <div className="space-y-1">
              <div className="text-xs text-gray-500">Recent cycles:</div>
              {status.recent_activity_log.slice().reverse().slice(0, 4).map((log, i) => (
                <div key={i} className="flex justify-between text-xs bg-gray-900 rounded px-2 py-1">
                  <span className="text-gray-400 truncate max-w-[60%]">{log.topic}</span>
                  <span className="text-green-400">+{log.papers_added} papers</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* ── Citation Expansion for Selected Node ── */}
        <div className="px-4 py-3">
          <div className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">
            Expand Citation Graph
          </div>
          {selectedNode ? (
            <div className="space-y-2">
              <div className="bg-gray-900 rounded-lg border border-gray-700 px-3 py-2">
                <div className="text-xs text-gray-500">Selected node</div>
                <div className="text-sm text-white truncate font-medium">{selectedNode.name}</div>
                <div className="text-xs text-gray-500">{selectedNode.type} · {selectedNode.domain}</div>
              </div>
              <button
                onClick={crawlSelectedNode}
                disabled={isCrawling}
                className="w-full py-2 rounded-lg text-sm font-semibold bg-orange-900/30 border border-orange-700 text-orange-300 hover:bg-orange-800/40 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
              >
                {isCrawling ? '⏳ Crawling citations...' : '🔗 Expand Citations (±6 hops)'}
              </button>
              {crawlResult && !crawlResult.error && (
                <div className="text-xs bg-orange-900/20 border border-orange-800 rounded px-3 py-2 text-orange-300">
                  <div className="font-semibold">Citation crawl complete</div>
                  <div>+{crawlResult.new_nodes_added} new papers · {crawlResult.total_citations_linked} citation links created</div>
                </div>
              )}
              {crawlResult?.error && (
                <div className="text-xs bg-red-900/20 border border-red-800 rounded px-3 py-2 text-red-400">
                  {crawlResult.error}
                </div>
              )}
            </div>
          ) : (
            <div className="text-xs text-gray-600 bg-gray-900 rounded-lg px-3 py-4 text-center border border-dashed border-gray-800">
              Select a node in the Knowledge Graph to expand its citation network
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
