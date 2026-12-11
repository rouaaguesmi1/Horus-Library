import React, { useState, useEffect, useRef } from 'react';
import { Bot, Sparkles, X, CheckCircle, AlertTriangle, ArrowRight } from 'lucide-react';
import { AgentEvent, GraphNode } from '../../lib/types';
import { api } from '../../lib/api';

interface AgentStreamModalProps {
  isOpen: boolean;
  initialQuery?: string;
  onClose: () => void;
  onSelectNode: (node: GraphNode) => void;
  onRefreshGraph: () => void;
}

export const AgentStreamModal: React.FC<AgentStreamModalProps> = ({
  isOpen,
  initialQuery = 'Mathematical roots of transformers and cognitive attention',
  onClose,
  onSelectNode,
  onRefreshGraph
}) => {
  const [query, setQuery] = useState<string>(initialQuery);
  const [events, setEvents] = useState<AgentEvent[]>([]);
  const [running, setRunning] = useState<boolean>(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [events]);

  const handleStartInvestigation = () => {
    if (!query.trim() || running) return;
    setEvents([]);
    setRunning(true);

    const closeStream = api.streamAgentInvestigation(
      query,
      undefined,
      (evt) => {
        setEvents((prev) => [...prev, evt]);
        if (evt.stage === 'EXPLAIN') {
          setRunning(false);
          onRefreshGraph();
        }
      },
      (err) => {
        console.error('Agent stream error:', err);
        setRunning(false);
      }
    );
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md select-none p-4">
      <div className="w-full max-w-3xl h-[600px] bg-[#130a24] rounded-2xl border border-[rgba(212,175,55,0.4)] shadow-[0_0_60px_rgba(212,175,55,0.18),0_0_100px_rgba(124,58,237,0.12)] flex flex-col overflow-hidden animate-fade-in">
        {/* Header */}
        <div className="p-4 border-b border-[rgba(212,175,55,0.2)] flex items-center justify-between bg-[#0d0a14]">
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 rounded-full bg-[rgba(212,175,55,0.1)] border border-[rgba(212,175,55,0.45)] flex items-center justify-center text-[#D4AF37] shadow-[0_0_12px_rgba(212,175,55,0.25)] text-lg">
              𓂀
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#E8D5A3] flex items-center space-x-2 font-display tracking-widest uppercase">
                <span>Horus Autonomous Intelligence Engine</span>
                <span className={`w-2 h-2 rounded-full ${running ? 'bg-[#D4AF37] animate-ping' : 'bg-[#7a6040]'}`}></span>
              </h2>
              <p className="text-[11px] font-mono text-[#D4AF37]">Autonomous Multi-Step Discovery Matrix</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1 rounded hover:bg-[#1e0f3a] text-[#9d8060] hover:text-[#E8D5A3] transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Query Input */}
        <div className="p-4 border-b border-[rgba(212,175,55,0.2)] flex items-center space-x-2 bg-[#0a0806]">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Inscribe research inquiry (e.g. 'How did cybernetics lead to RL?')..."
            className="flex-1 bg-[#160b2c] border border-[rgba(212,175,55,0.25)] rounded-lg px-3 py-2 text-xs text-[#E8D5A3] placeholder-[#7a6040] focus:border-[#D4AF37] focus:ring-1 focus:ring-[#D4AF37]/30 transition-all font-serif"
          />
          <button
            onClick={handleStartInvestigation}
            disabled={running || !query.trim()}
            className="px-4 py-2 rounded-lg bg-gradient-to-r from-[#92400e] via-[#D4AF37] to-[#7c3aed] text-[#0a0806] font-bold text-xs flex items-center space-x-1.5 shadow-[0_0_15px_rgba(212,175,55,0.3)] disabled:opacity-50 hover:brightness-110 transition-all"
          >
            {running ? <Sparkles className="w-4 h-4 animate-spin text-[#0a0806]" /> : <Sparkles className="w-4 h-4 text-[#0a0806]" />}
            <span className="tracking-wider uppercase">{running ? 'Synthesizing...' : 'Commence Nexus'}</span>
          </button>
        </div>

        {/* Event Stream Terminal */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 bg-[#0a0806] font-mono text-xs space-y-3">
          {events.length === 0 && !running ? (
            <div className="h-full flex flex-col items-center justify-center text-[#7a6040] text-center">
              <div className="text-4xl text-[#D4AF37]/30 mb-2">𓇳</div>
              <p className="font-display tracking-widest text-[#9d8060] uppercase text-xs">Ready to unleash research state machine</p>
              <p className="text-[11px] mt-1 text-[#7a6040] max-w-sm font-serif">
                The agent will traverse the global corpus, query historical lineages, formulate cross-disciplinary candidate hypotheses, verify proofs, and expand your living knowledge graph.
              </p>
            </div>
          ) : (
            events.map((evt, idx) => {
              let stageBadge = 'text-[#c084fc] bg-[rgba(124,58,237,0.15)] border-[rgba(124,58,237,0.3)]';
              if (evt.stage === 'VERIFY') stageBadge = 'text-[#fbbf24] bg-[rgba(245,158,11,0.15)] border-[rgba(245,158,11,0.3)]';
              if (evt.stage === 'EXPLAIN') stageBadge = 'text-[#D4AF37] bg-[rgba(212,175,55,0.15)] border-[rgba(212,175,55,0.35)]';

              return (
                <div key={idx} className="p-3.5 rounded-lg bg-[#130a24] border border-[rgba(212,175,55,0.15)] space-y-1.5 shadow-[0_2px_10px_rgba(0,0,0,0.5)] animate-fade-in">
                  <div className="flex items-center justify-between text-[10px]">
                    <span className={`px-2 py-0.5 rounded border uppercase tracking-widest font-semibold ${stageBadge}`}>
                      {evt.stage}
                    </span>
                    <span className="text-[#7a6040]">
                      {new Date(evt.timestamp).toLocaleTimeString()}
                    </span>
                  </div>

                  <p className="text-[#E8D5A3] text-xs leading-relaxed font-serif">{evt.message}</p>

                  {/* Render payload details */}
                  {evt.payload && Object.keys(evt.payload).length > 0 && (
                    <div className="text-[11px] text-[#9d8060] bg-[#0d0a14] p-2.5 rounded mt-1.5 border border-[rgba(212,175,55,0.15)] overflow-x-auto font-mono">
                      {evt.payload.top_matches && (
                        <div>
                          <span className="text-[#D4AF37]">Archival Anchors:</span> {evt.payload.top_matches.join(', ')}
                        </div>
                      )}
                      {evt.payload.relation && (
                        <div className="text-[#F0C040]">
                          Asserting [{evt.payload.relation}] to {evt.payload.target} (Certainty: {Math.round(evt.payload.confidence * 100)}%)
                        </div>
                      )}
                      {evt.payload.established_connections && (
                        <div className="space-y-1">
                          <div className="text-[#D4AF37] font-semibold">Inscribed New Sacred Links:</div>
                          {evt.payload.established_connections.map((c: any, i: number) => (
                            <div key={i} className="text-[#E8D5A3] pl-2">
                              ✦ [{c.relation_type}] {c.target_node.name} ({Math.round(c.confidence * 100)}% conf)
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
