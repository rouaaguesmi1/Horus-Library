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
  { value: 'all', label: 'All Scrolls (OpenAlex + arXiv)' },
  { value: 'openalex', label: 'OpenAlex Archive (250M+ Works)' },
  { value: 'arxiv', label: 'arXiv Preprints Codex' },
];

const STAGE_COLORS: Record<string, string> = {
  CONNECT: 'text-[#c084fc]',
  RETRIEVE: 'text-[#D4AF37]',
  INGEST: 'text-[#F0C040]',
  DEDUPLICATE: 'text-[#fbbf24]',
  CONCEPT: 'text-[#e879f9]',
  CITE: 'text-[#f59e0b]',
  COMPLETE: 'text-[#34d399]',
  ERROR: 'text-[#f87171]',
};

const STAGE_ICONS: Record<string, string> = {
  CONNECT: '✦',
  RETRIEVE: '𓂀',
  INGEST: '𓇳',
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
      // Backend warming up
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
    <div className="flex flex-col h-full bg-[#0a0806] text-[#E8D5A3] overflow-hidden select-none border-r border-[rgba(212,175,55,0.2)]">
      {/* Header */}
      <div className="px-4 pt-4 pb-3 border-b border-[rgba(212,175,55,0.2)] bg-[#0d0a14]">
        <div className="flex items-center gap-2 mb-1">
          <span className="text-[#D4AF37] text-lg">𓂀</span>
          <h2 className="text-sm font-bold tracking-widest uppercase text-[#D4AF37] font-display">Infinite Harvester</h2>
          {isContinuous && (
            <span className="ml-auto text-xs bg-[rgba(16,185,129,0.15)] text-[#6ee7b7] border border-[rgba(16,185,129,0.4)] rounded-full px-2.5 py-0.5 animate-pulse font-mono">
              ● Autonomous Ingestion
            </span>
          )}
        </div>
        <p className="text-xs text-[#9d8060] font-serif">Queries OpenAlex, arXiv, & CrossRef to expand the eternal library continuously.</p>
      </div>

      <div className="flex-1 overflow-y-auto">
        {/* Live Counters */}
        {status && (
          <div className="grid grid-cols-3 gap-2 px-4 py-3 border-b border-[rgba(212,175,55,0.15)] bg-[#10071e]/50">
            <div className="bg-[#160b2c] rounded-lg p-2.5 text-center border border-[rgba(212,175,55,0.2)] shadow-[0_2px_8px_rgba(0,0,0,0.5)]">
              <div className="text-xl font-mono font-bold text-[#F0C040]">{status.total_harvested_count}</div>
              <div className="text-[10px] uppercase tracking-wider text-[#9d8060] mt-0.5">Treatises Ingested</div>
            </div>
            <div className="bg-[#160b2c] rounded-lg p-2.5 text-center border border-[rgba(212,175,55,0.2)] shadow-[0_2px_8px_rgba(0,0,0,0.5)]">
              <div className="text-xl font-mono font-bold text-[#c084fc]">{status.total_crawled_citations}</div>
              <div className="text-[10px] uppercase tracking-wider text-[#9d8060] mt-0.5">Citations Linked</div>
            </div>
            <div className="bg-[#160b2c] rounded-lg p-2.5 text-center border border-[rgba(212,175,55,0.2)] shadow-[0_2px_8px_rgba(0,0,0,0.5)]">
              <div className={`text-xl font-mono font-bold ${isContinuous ? 'text-[#34d399]' : 'text-[#7a6040]'}`}>
                {isContinuous ? 'ON' : 'OFF'}
              </div>
              <div className="text-[10px] uppercase tracking-wider text-[#9d8060] mt-0.5">Autonomous</div>
            </div>
          </div>
        )}

        {/* Topic Harvest Form */}
        <div className="px-4 py-3 border-b border-[rgba(212,175,55,0.15)] space-y-3">
          <div className="text-xs font-bold uppercase tracking-widest text-[#D4AF37]">
            Treatise Acquisition
          </div>

          <div>
            <label className="text-xs text-[#9d8060] mb-1 block font-serif">Research Theme / Inscription Query</label>
            <input
              className="w-full bg-[#160b2c] border border-[rgba(212,175,55,0.25)] rounded-lg px-3 py-2 text-xs text-[#E8D5A3] placeholder-[#7a6040] focus:border-[#D4AF37] focus:ring-1 focus:ring-[#D4AF37]/30 transition-all font-serif"
              value={topic}
              onChange={e => setTopic(e.target.value)}
              placeholder="e.g. transformer attention mechanisms"
              onKeyDown={e => e.key === 'Enter' && !isStreaming && startHarvest()}
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs text-[#9d8060] mb-1 block font-serif">Domain</label>
              <select
                className="w-full bg-[#160b2c] border border-[rgba(212,175,55,0.25)] rounded-lg px-2.5 py-1.5 text-xs text-[#E8D5A3] focus:border-[#D4AF37] cursor-pointer"
                value={domain}
                onChange={e => setDomain(e.target.value)}
              >
                {DOMAINS.map(d => <option key={d} value={d} className="bg-[#10071e]">{d}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs text-[#9d8060] mb-1 block font-serif">Corpus Source</label>
              <select
                className="w-full bg-[#160b2c] border border-[rgba(212,175,55,0.25)] rounded-lg px-2.5 py-1.5 text-xs text-[#E8D5A3] focus:border-[#D4AF37] cursor-pointer"
                value={source}
                onChange={e => setSource(e.target.value)}
              >
                {SOURCES.map(s => <option key={s.value} value={s.value} className="bg-[#10071e]">{s.label}</option>)}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 items-end">
            <div>
              <label className="text-xs text-[#9d8060] mb-1 block font-serif">Batch Volume: <span className="text-[#F0C040] font-mono">{maxPapers}</span></label>
              <input
                type="range" min={2} max={20} value={maxPapers}
                onChange={e => setMaxPapers(+e.target.value)}
                className="w-full accent-[#D4AF37] cursor-pointer"
              />
            </div>
            <label className="flex items-center gap-2 text-xs text-[#E8D5A3] cursor-pointer pb-1 font-serif">
              <input
                type="checkbox"
                checked={crawlCitations}
                onChange={e => setCrawlCitations(e.target.checked)}
                className="w-4 h-4 accent-[#D4AF37] rounded"
              />
              Crawl Citation Links
            </label>
          </div>

          <button
            onClick={startHarvest}
            className={`w-full py-2.5 rounded-lg text-xs font-bold uppercase tracking-wider transition-all shadow-lg ${
              isStreaming
                ? 'bg-[rgba(185,28,28,0.2)] border border-[rgba(185,28,28,0.5)] text-[#f87171] hover:bg-[rgba(185,28,28,0.3)]'
                : 'bg-gradient-to-r from-[#92400e] via-[#D4AF37] to-[#7c3aed] text-[#0a0806] hover:brightness-110 shadow-[0_0_15px_rgba(212,175,55,0.2)]'
            }`}
          >
            {isStreaming ? '⏹ Abort Harvest Stream' : '▶ Harvest Knowledge Now'}
          </button>
        </div>

        {/* Live SSE Stream Log */}
        {events.length > 0 && (
          <div className="px-4 py-3 border-b border-[rgba(212,175,55,0.15)] bg-[#0d0a14]/60">
            <div className="text-xs font-bold uppercase tracking-widest text-[#D4AF37] mb-2">
              Ingestion Stream Scroll
            </div>
            <div className="bg-[#0a0806] rounded-lg border border-[rgba(212,175,55,0.2)] p-2.5 max-h-56 overflow-y-auto font-mono text-xs space-y-1.5 shadow-inner">
              {events.map((evt, i) => (
                <div key={i} className="flex gap-2">
                  <span className="text-[#7a6040] select-none text-[10px]">
                    {new Date(evt.timestamp).toLocaleTimeString()}
                  </span>
                  <span className="select-none">{STAGE_ICONS[evt.stage] ?? '•'}</span>
                  <span className={STAGE_COLORS[evt.stage] ?? 'text-[#E8D5A3]'}>
                    {evt.message}
                  </span>
                </div>
              ))}
              <div ref={logEndRef} />
            </div>
          </div>
        )}

        {/* Autonomous Continuous Harvester */}
        <div className="px-4 py-3 border-b border-[rgba(212,175,55,0.15)] space-y-3">
          <div className="text-xs font-bold uppercase tracking-widest text-[#D4AF37]">
            Autonomous Background Expansion
          </div>
          <p className="text-xs text-[#9d8060] font-serif leading-relaxed">
            Cycles continuously through 12 foundational scientific disciplines, perpetually expanding your personal knowledge graph.
          </p>
          <div className="flex gap-2 items-center">
            <label className="text-xs text-[#9d8060] whitespace-nowrap font-serif">Interval Cycle (sec):</label>
            <input
              type="number" min={30} max={600} value={continuousInterval}
              onChange={e => setContinuousInterval(+e.target.value)}
              className="w-20 bg-[#160b2c] border border-[rgba(212,175,55,0.25)] rounded px-2 py-1 text-xs text-[#E8D5A3] font-mono focus:border-[#D4AF37]"
            />
          </div>
          <button
            onClick={toggleContinuous}
            className={`w-full py-2.5 rounded-lg text-xs font-bold uppercase tracking-wider border transition-all ${
              isContinuous
                ? 'bg-[rgba(16,185,129,0.15)] border-[rgba(16,185,129,0.4)] text-[#6ee7b7] hover:bg-[rgba(185,28,28,0.2)] hover:border-[rgba(185,28,28,0.4)] hover:text-[#f87171]'
                : 'bg-[rgba(124,58,237,0.15)] border-[rgba(124,58,237,0.35)] text-[#c084fc] hover:bg-[rgba(124,58,237,0.25)] shadow-[0_0_12px_rgba(124,58,237,0.1)]'
            }`}
          >
            {isContinuous ? '⏹ Halt Autonomous Expansion' : '🤖 Awaken Eternal Ingestion'}
          </button>
        </div>

        {/* Citation Expansion for Selected Node */}
        <div className="px-4 py-3">
          <div className="text-xs font-bold uppercase tracking-widest text-[#D4AF37] mb-2">
            Expand Citation Hierarchy
          </div>
          {selectedNode ? (
            <div className="space-y-2">
              <div className="bg-[#160b2c] rounded-lg border border-[rgba(212,175,55,0.25)] px-3 py-2">
                <div className="text-[10px] uppercase tracking-wider text-[#9d8060]">Active Inscription</div>
                <div className="text-xs text-[#E8D5A3] truncate font-bold font-display">{selectedNode.name}</div>
                <div className="text-[10px] text-[#c084fc] font-mono">{selectedNode.type} · {selectedNode.domain}</div>
              </div>
              <button
                onClick={crawlSelectedNode}
                disabled={isCrawling}
                className="w-full py-2 rounded-lg text-xs font-bold uppercase tracking-wider bg-[rgba(212,175,55,0.1)] border border-[rgba(212,175,55,0.35)] text-[#F0C040] hover:bg-[rgba(212,175,55,0.2)] disabled:opacity-50 transition-all shadow-[0_0_10px_rgba(212,175,55,0.1)]"
              >
                {isCrawling ? '⏳ Traversing Citation Scrolls...' : '🔗 Ingest Bidirectional Citations (±6 Hops)'}
              </button>
              {crawlResult && !crawlResult.error && (
                <div className="text-xs bg-[rgba(212,175,55,0.08)] border border-[rgba(212,175,55,0.3)] rounded-lg p-2.5 text-[#D4AF37] font-serif">
                  <div className="font-bold">✦ Citation Hierarchy Integrated</div>
                  <div>+{crawlResult.new_nodes_added} treatises discovered · {crawlResult.total_citations_linked} links recorded</div>
                </div>
              )}
            </div>
          ) : (
            <div className="text-xs text-[#7a6040] bg-[#160b2c]/40 rounded-lg px-3 py-4 text-center border border-dashed border-[rgba(212,175,55,0.2)] font-serif">
              Select an entity on the Celestial Matrix to expand its scholastic lineage.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
