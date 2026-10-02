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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm select-none p-4">
      <div
        className="w-full max-w-3xl h-[600px] rounded-2xl flex flex-col overflow-hidden"
        style={{
          background: '#130a24',
          border: '1px solid rgba(212,175,55,0.3)',
          boxShadow: '0 0 60px rgba(212,175,55,0.15), 0 0 120px rgba(124,58,237,0.1)',
        }}
      >
        {/* ── Header ── */}
        <div
          className="p-4 flex items-center justify-between flex-shrink-0"
          style={{
            background: '#0d0a14',
            borderBottom: '1px solid rgba(212,175,55,0.25)',
          }}
        >
          <div className="flex items-center space-x-3">
            {/* Bot icon */}
            <div
              className="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0"
              style={{
                background: 'rgba(212,175,55,0.08)',
                border: '1px solid rgba(212,175,55,0.4)',
              }}
            >
              <Bot className="w-5 h-5 animate-pulse" style={{ color: '#D4AF37' }} />
            </div>

            <div>
              <h2
                className="text-sm font-bold tracking-wide flex items-center space-x-2 uppercase"
                style={{ color: '#E8D5A3', letterSpacing: '0.08em' }}
              >
                <span>JARVIS Scientific Research Agent</span>
                {/* Running indicator dot */}
                <span
                  className={`w-2 h-2 rounded-full flex-shrink-0 ${running ? 'animate-ping' : ''}`}
                  style={{ background: running ? '#D4AF37' : '#3a2e1e' }}
                />
              </h2>
              <p
                className="text-[11px] font-mono mt-0.5"
                style={{ color: '#C9A84C' }}
              >
                Autonomous Evidence-Backed Discovery Loop
              </p>
            </div>
          </div>

          {/* Close button */}
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg transition-colors duration-200"
            style={{ color: '#9d8060' }}
            onMouseEnter={(e) => (e.currentTarget.style.color = '#D4AF37')}
            onMouseLeave={(e) => (e.currentTarget.style.color = '#9d8060')}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* ── Query Input ── */}
        <div
          className="p-4 flex items-center space-x-3 flex-shrink-0"
          style={{
            background: '#0a0806',
            borderBottom: '1px solid rgba(212,175,55,0.2)',
          }}
        >
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Specify research inquiry (e.g. 'How did cybernetics lead to RL?')..."
            className="flex-1 rounded-lg px-3 py-2 text-xs focus:outline-none transition-all duration-200"
            style={{
              background: '#160b2c',
              border: '1px solid rgba(212,175,55,0.2)',
              color: '#E8D5A3',
            }}
            onFocus={(e) => (e.currentTarget.style.borderColor = 'rgba(212,175,55,0.6)')}
            onBlur={(e) => (e.currentTarget.style.borderColor = 'rgba(212,175,55,0.2)')}
          />
          <button
            onClick={handleStartInvestigation}
            disabled={running || !query.trim()}
            className="px-4 py-2 rounded-lg font-bold text-xs flex items-center space-x-1.5 disabled:opacity-50 transition-all duration-200"
            style={{
              background: 'linear-gradient(135deg, #92400e, #581c87)',
              color: '#E8D5A3',
              border: '1px solid rgba(212,175,55,0.25)',
            }}
            onMouseEnter={(e) => {
              if (!e.currentTarget.disabled) {
                e.currentTarget.style.boxShadow = '0 0 16px rgba(212,175,55,0.35)';
              }
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.boxShadow = 'none';
            }}
          >
            {running
              ? <Sparkles className="w-4 h-4 animate-spin" style={{ color: '#D4AF37' }} />
              : <Sparkles className="w-4 h-4" style={{ color: '#D4AF37' }} />
            }
            <span>{running ? 'Investigating...' : 'Run Investigation'}</span>
          </button>
        </div>

        {/* ── Event Stream ── */}
        <div
          ref={scrollRef}
          className="flex-1 overflow-y-auto p-4 font-mono text-xs space-y-3"
          style={{ background: '#0a0806' }}
        >
          {events.length === 0 && !running ? (
            /* ── Empty state ── */
            <div className="h-full flex flex-col items-center justify-center text-center space-y-3">
              <span
                className="text-5xl select-none"
                style={{ color: 'rgba(212,175,55,0.25)', lineHeight: 1 }}
              >
                𓂀
              </span>
              <p style={{ color: '#7a6040' }}>Ready to deploy research state machine.</p>
              <p className="text-[11px] max-w-sm leading-relaxed" style={{ color: '#4a3820' }}>
                The agent will plan, search academic literature, traverse the knowledge
                graph, propose cross-domain candidate connections, verify evidence, and
                commit verified relationships.
              </p>
            </div>
          ) : (
            events.map((evt, idx) => {
              // ── Stage badge colours ──
              let badgeStyle: React.CSSProperties = {
                color: '#a78bfa',
                background: 'rgba(109,40,217,0.18)',
                border: '1px solid rgba(109,40,217,0.4)',
              };
              if (evt.stage === 'VERIFY') {
                badgeStyle = {
                  color: '#fbbf24',
                  background: 'rgba(120,53,15,0.35)',
                  border: '1px solid rgba(251,191,36,0.4)',
                };
              }
              if (evt.stage === 'EXPLAIN') {
                badgeStyle = {
                  color: '#D4AF37',
                  background: 'rgba(212,175,55,0.12)',
                  border: '1px solid rgba(212,175,55,0.45)',
                };
              }

              return (
                <div
                  key={idx}
                  className="p-3 rounded-lg space-y-1"
                  style={{
                    background: '#130a24',
                    border: '1px solid rgba(212,175,55,0.1)',
                  }}
                >
                  {/* Stage + timestamp row */}
                  <div className="flex items-center justify-between text-[10px]">
                    <span
                      className="px-1.5 py-0.5 rounded uppercase tracking-widest"
                      style={badgeStyle}
                    >
                      {evt.stage}
                    </span>
                    <span style={{ color: '#5a4530' }}>
                      {new Date(evt.timestamp).toLocaleTimeString()}
                    </span>
                  </div>

                  {/* Message */}
                  <p className="text-xs leading-relaxed" style={{ color: '#E8D5A3' }}>
                    {evt.message}
                  </p>

                  {/* Payload details */}
                  {evt.payload && Object.keys(evt.payload).length > 0 && (
                    <div
                      className="text-[11px] p-2 rounded mt-1 overflow-x-auto space-y-1"
                      style={{
                        background: '#160b2c',
                        border: '1px solid rgba(212,175,55,0.1)',
                        color: '#9d8060',
                      }}
                    >
                      {evt.payload.top_matches && (
                        <div>
                          <span style={{ color: '#D4AF37' }}>Anchors:</span>{' '}
                          {evt.payload.top_matches.join(', ')}
                        </div>
                      )}
                      {evt.payload.relation && (
                        <div style={{ color: '#fbbf24' }}>
                          Validating [{evt.payload.relation}] to {evt.payload.target}{' '}
                          (Confidence: {Math.round(evt.payload.confidence * 100)}%)
                        </div>
                      )}
                      {evt.payload.established_connections && (
                        <div className="space-y-1">
                          <div className="font-semibold" style={{ color: '#D4AF37' }}>
                            Established New Knowledge Graph Connections:
                          </div>
                          {evt.payload.established_connections.map((c: any, i: number) => (
                            <div key={i} className="pl-2" style={{ color: '#E8D5A3' }}>
                              • [{c.relation_type}] {c.target_node.name}{' '}
                              ({Math.round(c.confidence * 100)}% conf)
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
