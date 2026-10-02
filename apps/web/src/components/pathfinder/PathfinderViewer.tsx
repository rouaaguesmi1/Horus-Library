import React, { useState, useEffect } from 'react';
import { Compass, ArrowRight, Sparkles, AlertCircle, ArrowDown } from 'lucide-react';
import { GraphNode, PathfinderResult } from '../../lib/types';
import { api } from '../../lib/api';

interface PathfinderViewerProps {
  nodes: GraphNode[];
  onSelectNode: (node: GraphNode) => void;
}

export const PathfinderViewer: React.FC<PathfinderViewerProps> = ({ nodes, onSelectNode }) => {
  const [sourceId, setSourceId] = useState<string>('field:cybernetics');
  const [targetId, setTargetId] = useState<string>('concept:ai_agent');
  const [result, setResult] = useState<PathfinderResult | null>(null);
  const [loading, setLoading] = useState<boolean>(false);

  // Auto-run default pathfinder
  useEffect(() => {
    if (nodes.length > 0) {
      handleSearch();
    }
  }, [nodes]);

  const handleSearch = async () => {
    if (!sourceId || !targetId) return;
    setLoading(true);
    try {
      const res = await api.findIntellectualPath(sourceId, targetId);
      setResult(res);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="w-full h-full flex flex-col select-none overflow-hidden"
      style={{ background: '#0a0806', color: '#E8D5A3' }}
    >
      {/* Controls Bar */}
      <div
        className="p-4 space-y-3"
        style={{
          background: '#130a24',
          borderBottom: '1px solid rgba(212,175,55,0.2)',
        }}
      >
        <div className="flex items-center space-x-2">
          <Compass className="w-4 h-4" style={{ color: '#D4AF37' }} />
          <h2
            className="text-xs font-semibold uppercase tracking-widest"
            style={{ color: '#C9A84C', fontFamily: 'serif', letterSpacing: '0.18em' }}
          >
            ⊕ Research Pathfinder — Lineage Navigation
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Source selector */}
          <div className="flex-1 min-w-[200px]">
            <label
              className="text-[10px] font-mono uppercase block mb-1"
              style={{ color: '#9d8060', letterSpacing: '0.12em' }}
            >
              Origin Paradigm / Node (A)
            </label>
            <select
              value={sourceId}
              onChange={(e) => setSourceId(e.target.value)}
              className="w-full rounded px-3 py-1.5 text-xs focus:outline-none transition-all"
              style={{
                background: '#0d0a10',
                border: '1px solid rgba(212,175,55,0.25)',
                color: '#E8D5A3',
              }}
              onFocus={(e) => (e.currentTarget.style.borderColor = 'rgba(212,175,55,0.6)')}
              onBlur={(e) => (e.currentTarget.style.borderColor = 'rgba(212,175,55,0.25)')}
            >
              {nodes.map(n => (
                <option key={n.id} value={n.id} style={{ background: '#130a24' }}>
                  {n.name} ({n.domain})
                </option>
              ))}
            </select>
          </div>

          <ArrowRight className="w-4 h-4 mt-4 self-center" style={{ color: '#D4AF37' }} />

          {/* Target selector */}
          <div className="flex-1 min-w-[200px]">
            <label
              className="text-[10px] font-mono uppercase block mb-1"
              style={{ color: '#9d8060', letterSpacing: '0.12em' }}
            >
              Destination Paradigm / Node (B)
            </label>
            <select
              value={targetId}
              onChange={(e) => setTargetId(e.target.value)}
              className="w-full rounded px-3 py-1.5 text-xs focus:outline-none transition-all"
              style={{
                background: '#0d0a10',
                border: '1px solid rgba(212,175,55,0.25)',
                color: '#E8D5A3',
              }}
              onFocus={(e) => (e.currentTarget.style.borderColor = 'rgba(212,175,55,0.6)')}
              onBlur={(e) => (e.currentTarget.style.borderColor = 'rgba(212,175,55,0.25)')}
            >
              {nodes.map(n => (
                <option key={n.id} value={n.id} style={{ background: '#130a24' }}>
                  {n.name} ({n.domain})
                </option>
              ))}
            </select>
          </div>

          {/* Search button */}
          <div className="mt-4">
            <button
              onClick={handleSearch}
              disabled={loading}
              className="px-4 py-1.5 rounded text-xs font-semibold flex items-center space-x-1.5 transition-all"
              style={{
                background: 'transparent',
                border: '1px solid rgba(212,175,55,0.5)',
                color: '#D4AF37',
                boxShadow: loading ? 'none' : '0 0 12px rgba(212,175,55,0.2)',
                opacity: loading ? 0.6 : 1,
                letterSpacing: '0.06em',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = 'rgba(212,175,55,0.1)';
                e.currentTarget.style.boxShadow = '0 0 20px rgba(212,175,55,0.35)';
                e.currentTarget.style.borderColor = 'rgba(212,175,55,0.8)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'transparent';
                e.currentTarget.style.boxShadow = '0 0 12px rgba(212,175,55,0.2)';
                e.currentTarget.style.borderColor = 'rgba(212,175,55,0.5)';
              }}
            >
              {loading ? (
                <Sparkles className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Compass className="w-3.5 h-3.5" />
              )}
              <span>Trace Lineage</span>
            </button>
          </div>
        </div>
      </div>

      {/* Results View */}
      <div className="flex-1 overflow-y-auto p-6" style={{
        scrollbarWidth: 'thin',
        scrollbarColor: 'rgba(212,175,55,0.3) transparent',
      }}>
        {loading ? (
          <div className="w-full h-64 flex items-center justify-center font-mono text-xs" style={{ color: '#C9A84C' }}>
            <Sparkles className="w-4 h-4 animate-spin mr-2" />
            <span style={{ letterSpacing: '0.08em' }}>Calculating multi-hop conceptual trajectory...</span>
          </div>
        ) : result?.success && result.steps ? (
          <div className="max-w-3xl mx-auto space-y-4">
            {/* Trajectory summary */}
            <div
              className="p-3 rounded-lg text-xs font-mono leading-relaxed"
              style={{
                background: 'rgba(212,175,55,0.06)',
                border: '1px solid rgba(212,175,55,0.2)',
                color: '#DCC580',
              }}
            >
              {result.trajectory_summary}
            </div>

            {/* Stepper */}
            <div className="space-y-3">
              {result.steps.map((step, idx) => (
                <div key={idx} className="relative flex flex-col items-center">
                  {/* Step card */}
                  <div
                    className="w-full rounded-xl shadow-lg space-y-2 transition-all"
                    style={{
                      background: '#160b2c',
                      border: '1px solid rgba(212,175,55,0.12)',
                      borderLeft: '3px solid rgba(212,175,55,0.6)',
                      padding: '1rem',
                    }}
                    onMouseEnter={(e) => {
                      (e.currentTarget as HTMLDivElement).style.borderColor = 'rgba(212,175,55,0.4)';
                      (e.currentTarget as HTMLDivElement).style.boxShadow = '0 0 18px rgba(212,175,55,0.1)';
                    }}
                    onMouseLeave={(e) => {
                      (e.currentTarget as HTMLDivElement).style.borderColor = 'rgba(212,175,55,0.12)';
                      (e.currentTarget as HTMLDivElement).style.boxShadow = 'none';
                    }}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        {/* Hop badge */}
                        <span
                          className="w-5 h-5 rounded-full font-mono text-[10px] flex items-center justify-center font-bold"
                          style={{
                            background: 'rgba(212,175,55,0.1)',
                            border: '1px solid rgba(212,175,55,0.3)',
                            color: '#D4AF37',
                          }}
                        >
                          {step.hop}
                        </span>
                        <h4
                          onClick={() => onSelectNode(step.from_node)}
                          className="text-sm font-bold cursor-pointer transition-colors"
                          style={{ color: '#F5E6C8' }}
                          onMouseEnter={(e) => (e.currentTarget.style.color = '#D4AF37')}
                          onMouseLeave={(e) => (e.currentTarget.style.color = '#F5E6C8')}
                        >
                          {step.from_node.name}
                        </h4>
                        <span className="text-[10px] font-mono" style={{ color: '#7a6040' }}>
                          ({step.from_node.temporal_anchor || 'N/A'})
                        </span>
                      </div>
                      {/* Domain pill */}
                      <span
                        className="text-[10px] font-mono px-2 py-0.5 rounded"
                        style={{
                          background: 'rgba(124,58,237,0.15)',
                          color: '#a78bfa',
                          border: '1px solid rgba(124,58,237,0.25)',
                        }}
                      >
                        {step.from_node.domain}
                      </span>
                    </div>

                    {/* Transition explanation */}
                    <div
                      className="p-3 rounded text-xs leading-relaxed"
                      style={{
                        background: '#0d0a10',
                        border: '1px solid rgba(212,175,55,0.12)',
                        color: '#DCC580',
                      }}
                    >
                      <span className="font-semibold" style={{ color: '#C9A84C' }}>
                        Epistemic Transition:{' '}
                      </span>
                      {step.transition_explanation}
                    </div>

                    <div className="flex items-center justify-end text-[11px] space-x-2 pt-1" style={{ color: '#7a6040' }}>
                      <span>Transitions to:</span>
                      <span
                        onClick={() => onSelectNode(step.to_node)}
                        className="font-semibold cursor-pointer transition-colors"
                        style={{ color: '#C9A84C' }}
                        onMouseEnter={(e) => {
                          (e.currentTarget as HTMLSpanElement).style.textDecoration = 'underline';
                          (e.currentTarget as HTMLSpanElement).style.color = '#D4AF37';
                        }}
                        onMouseLeave={(e) => {
                          (e.currentTarget as HTMLSpanElement).style.textDecoration = 'none';
                          (e.currentTarget as HTMLSpanElement).style.color = '#C9A84C';
                        }}
                      >
                        {step.to_node.name}
                      </span>
                    </div>
                  </div>

                  {/* Connector arrow */}
                  {result.steps && idx < result.steps.length - 1 && (
                    <div className="py-2">
                      <ArrowDown className="w-4 h-4 animate-bounce" style={{ color: '#D4AF37' }} />
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        ) : (
          /* Empty / error state */
          <div
            className="max-w-md mx-auto p-6 rounded-xl text-center space-y-2 mt-8"
            style={{
              background: '#130a24',
              border: '1px solid rgba(212,175,55,0.12)',
            }}
          >
            <AlertCircle className="w-8 h-8 mx-auto" style={{ color: '#C9A84C' }} />
            <h3 className="text-sm font-semibold" style={{ color: '#E8D5A3', letterSpacing: '0.06em' }}>
              𓂀 No Direct Path Found
            </h3>
            <p className="text-xs leading-relaxed" style={{ color: '#7a6040' }}>
              {result?.message || 'Select an origin and destination node to calculate intellectual lineage.'}
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
