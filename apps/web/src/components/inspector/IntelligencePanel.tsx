import React, { useState, useEffect } from 'react';
import {
  X,
  ExternalLink,
  ShieldCheck,
  AlertTriangle,
  HelpCircle,
  Sparkles,
  GitBranch,
  BookOpen,
  ArrowRight,
  Check,
  ThumbsDown,
  Info,
  Calendar,
  Layers
} from 'lucide-react';
import { GraphNode, GraphEdge, CandidateConnection } from '../../lib/types';
import { api } from '../../lib/api';

interface IntelligencePanelProps {
  node: GraphNode | null;
  selectedEdge: GraphEdge | null;
  onClose: () => void;
  onNavigateToNode: (nodeId: string) => void;
  onCreateNoteForNode: (node: GraphNode) => void;
}

export const IntelligencePanel: React.FC<IntelligencePanelProps> = ({
  node,
  selectedEdge,
  onClose,
  onNavigateToNode,
  onCreateNoteForNode
}) => {
  const [activeTab, setActiveTab] = useState<'overview' | 'contradictions' | 'discoveries'>('overview');
  const [contradictionsData, setContradictionsData] = useState<any>(null);
  const [discoveredCandidates, setDiscoveredCandidates] = useState<CandidateConnection[]>([]);
  const [loadingDiscoveries, setLoadingDiscoveries] = useState<boolean>(false);
  const [feedbackSuccess, setFeedbackSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (!node) return;

    api.getContradictions(node.id).then(data => {
      setContradictionsData(data);
    }).catch(err => console.error(err));

    setLoadingDiscoveries(true);
    api.discoverConnections(node.id, undefined, 0.55).then(res => {
      setDiscoveredCandidates(res.candidates || []);
      setLoadingDiscoveries(false);
    }).catch(err => {
      console.error(err);
      setLoadingDiscoveries(false);
    });
  }, [node]);

  if (!node && !selectedEdge) {
    return (
      <aside className="w-96 h-full bg-[#130a24] border-l border-[rgba(212,175,55,0.2)] p-6 flex flex-col items-center justify-center text-center text-[#9d8060] shadow-[-10px_0_30px_rgba(0,0,0,0.5)]">
        <div className="w-12 h-12 rounded-full border border-[rgba(212,175,55,0.3)] bg-[rgba(212,175,55,0.05)] flex items-center justify-center text-[#D4AF37] mb-3 shadow-[0_0_15px_rgba(212,175,55,0.15)]">
          𓂀
        </div>
        <h3 className="text-sm font-bold tracking-widest uppercase text-[#D4AF37] font-display">Intelligence Inspector</h3>
        <p className="text-xs mt-2 text-[#9d8060] max-w-xs leading-relaxed font-serif">
          Select any node or conceptual relation in the knowledge matrix to reveal primary historical inscriptions, mathematical lineages, and autonomous syntheses.
        </p>
      </aside>
    );
  }

  // Edge Inspection View
  if (selectedEdge) {
    return (
      <aside className="w-96 h-full bg-[#130a24] border-l border-[rgba(212,175,55,0.2)] flex flex-col z-20 select-text shadow-[-10px_0_30px_rgba(0,0,0,0.5)] animate-fade-in">
        <div className="p-4 border-b border-[rgba(212,175,55,0.2)] flex items-center justify-between bg-[#0d0a14]">
          <div className="flex items-center space-x-2">
            <GitBranch className="w-4 h-4 text-[#D4AF37]" />
            <h2 className="text-xs font-bold uppercase tracking-widest text-[#D4AF37]">Nexus Link</h2>
          </div>
          <button onClick={onClose} className="p-1 rounded hover:bg-[#1e0f3a] text-[#9d8060] hover:text-[#E8D5A3] transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 flex-1 overflow-y-auto space-y-4">
          <div>
            <div className="text-[10px] font-mono text-[#D4AF37] uppercase tracking-widest">Relation Class</div>
            <div className="text-base font-bold text-[#E8D5A3] mt-0.5 font-display">{selectedEdge.relation}</div>
          </div>

          <div className="p-3 bg-[#160b2c] rounded-lg border border-[rgba(212,175,55,0.2)] space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#9d8060]">Epistemic Quality:</span>
              <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-semibold ${
                selectedEdge.epistemic_status === 'VERIFIED' ? 'badge-verified' :
                selectedEdge.epistemic_status === 'HYPOTHESIS' ? 'badge-hypothesis' : 'badge-inferred'
              }`}>
                {selectedEdge.epistemic_status}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#9d8060]">Certainty Metric:</span>
              <span className="font-mono text-[#D4AF37] font-semibold">{Math.round(selectedEdge.confidence * 100)}%</span>
            </div>
          </div>

          <div>
            <div className="text-xs font-semibold text-[#D4AF37] uppercase tracking-widest mb-1.5">Historical & Mathematical Rationale</div>
            <p className="text-xs text-[#E8D5A3] bg-[#0a0806] p-3 rounded-lg border border-[rgba(212,175,55,0.15)] leading-relaxed font-serif">
              {selectedEdge.reasoning || "Direct bibliographic lineage or empirical deduction preserved in scholarly archives."}
            </p>
          </div>

          <div className="pt-2 border-t border-[rgba(212,175,55,0.15)] space-y-2">
            <div className="text-xs font-medium text-[#9d8060]">Human Verification Protocol:</div>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => {
                  api.submitFeedback(selectedEdge.id, 'ACCEPT');
                  setFeedbackSuccess('Nexus verified in historical record.');
                }}
                className="flex items-center justify-center space-x-1.5 py-1.5 px-3 rounded-lg bg-[rgba(212,175,55,0.1)] hover:bg-[rgba(212,175,55,0.2)] border border-[rgba(212,175,55,0.4)] text-[#D4AF37] text-xs font-semibold transition-all shadow-[0_0_10px_rgba(212,175,55,0.1)]"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Sanction Link</span>
              </button>
              <button
                onClick={() => {
                  api.submitFeedback(selectedEdge.id, 'REJECT');
                  setFeedbackSuccess('Nexus challenged and suppressed.');
                }}
                className="flex items-center justify-center space-x-1.5 py-1.5 px-3 rounded-lg bg-[rgba(185,28,28,0.15)] hover:bg-[rgba(185,28,28,0.25)] border border-[rgba(185,28,28,0.4)] text-[#f87171] text-xs font-semibold transition-all"
              >
                <ThumbsDown className="w-3.5 h-3.5" />
                <span>Dismiss</span>
              </button>
            </div>
            {feedbackSuccess && (
              <div className="text-[11px] text-[#D4AF37] font-mono mt-1 text-center animate-fade-in">
                ✦ {feedbackSuccess}
              </div>
            )}
          </div>
        </div>
      </aside>
    );
  }

  if (!node) return null;

  return (
    <aside className="w-96 h-full bg-[#130a24] border-l border-[rgba(212,175,55,0.2)] flex flex-col z-20 select-text shadow-[-10px_0_30px_rgba(0,0,0,0.5)] animate-fade-in">
      {/* Header */}
      <div className="p-4 border-b border-[rgba(212,175,55,0.2)] bg-[#0d0a14]">
        <div className="flex items-start justify-between">
          <div className="space-y-1">
            <div className="flex items-center space-x-2">
              <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-semibold ${
                node.epistemic_status === 'VERIFIED' ? 'badge-verified' :
                node.epistemic_status === 'HYPOTHESIS' ? 'badge-hypothesis' : 'badge-inferred'
              }`}>
                {node.epistemic_status}
              </span>
              <span className="text-[10px] font-mono text-[#D4AF37] bg-[rgba(212,175,55,0.08)] px-2 py-0.5 rounded border border-[rgba(212,175,55,0.2)]">
                {node.type}
              </span>
            </div>
            <h2 className="text-base font-bold text-[#E8D5A3] leading-snug font-display pt-1">{node.name}</h2>
          </div>
          <button onClick={onClose} className="p-1 rounded hover:bg-[#1e0f3a] text-[#9d8060] hover:text-[#E8D5A3] transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center space-x-4 mt-3 text-xs text-[#9d8060]">
          {node.temporal_anchor && (
            <span className="flex items-center space-x-1 font-mono text-[#D4AF37]">
              <Calendar className="w-3 h-3" />
              <span>{node.temporal_anchor}</span>
            </span>
          )}
          <span className="flex items-center space-x-1">
            <Layers className="w-3 h-3 text-[#a855f7]" />
            <span>{node.domain}</span>
          </span>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-[rgba(212,175,55,0.2)] bg-[#0a0806] text-xs font-medium">
        <button
          onClick={() => setActiveTab('overview')}
          className={`flex-1 py-2.5 text-center border-b-2 tracking-wider transition-all font-semibold ${
            activeTab === 'overview'
              ? 'border-[#D4AF37] text-[#D4AF37] bg-[rgba(212,175,55,0.06)]'
              : 'border-transparent text-[#9d8060] hover:text-[#E8D5A3]'
          }`}
        >
          Chronicle
        </button>
        <button
          onClick={() => setActiveTab('contradictions')}
          className={`flex-1 py-2.5 text-center border-b-2 tracking-wider transition-all font-semibold ${
            activeTab === 'contradictions'
              ? 'border-[#D4AF37] text-[#D4AF37] bg-[rgba(212,175,55,0.06)]'
              : 'border-transparent text-[#9d8060] hover:text-[#E8D5A3]'
          }`}
        >
          Dialectics
        </button>
        <button
          onClick={() => setActiveTab('discoveries')}
          className={`flex-1 py-2.5 text-center border-b-2 tracking-wider transition-all font-semibold ${
            activeTab === 'discoveries'
              ? 'border-[#D4AF37] text-[#D4AF37] bg-[rgba(212,175,55,0.06)]'
              : 'border-transparent text-[#9d8060] hover:text-[#E8D5A3]'
          }`}
        >
          Syntheses
        </button>
      </div>

      {/* Content Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {activeTab === 'overview' && (
          <>
            <div>
              <div className="text-xs font-semibold text-[#D4AF37] uppercase tracking-widest mb-1.5">Treatise Inscription</div>
              <p className="text-xs text-[#E8D5A3] leading-relaxed bg-[#160b2c] p-3.5 rounded-lg border border-[rgba(212,175,55,0.2)] font-serif">
                {node.description}
              </p>
            </div>

            {node.subfields && node.subfields.length > 0 && (
              <div>
                <div className="text-xs font-semibold text-[#D4AF37] uppercase tracking-widest mb-1.5">Taxonomic Domains</div>
                <div className="flex flex-wrap gap-1.5">
                  {node.subfields.map(sf => (
                    <span key={sf} className="px-2.5 py-0.5 bg-[#160b2c] text-[#DCC580] text-[11px] rounded-full border border-[rgba(212,175,55,0.25)]">
                      {sf}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {node.metadata && Object.keys(node.metadata).length > 0 && (
              <div>
                <div className="text-xs font-semibold text-[#D4AF37] uppercase tracking-widest mb-1.5">Provenance & Archival Data</div>
                <div className="bg-[#160b2c] p-3 rounded-lg border border-[rgba(212,175,55,0.2)] space-y-1.5 text-xs font-mono">
                  {node.metadata.authors && (
                    <div className="text-[#E8D5A3]">
                      <span className="text-[#9d8060]">Scholars:</span> {Array.isArray(node.metadata.authors) ? node.metadata.authors.join(', ') : node.metadata.authors}
                    </div>
                  )}
                  {node.metadata.venue && (
                    <div className="text-[#E8D5A3]">
                      <span className="text-[#9d8060]">Academy/Codex:</span> {node.metadata.venue}
                    </div>
                  )}
                  {node.metadata.doi && (
                    <div className="text-[#D4AF37] truncate">
                      <span className="text-[#9d8060]">DOI:</span> {node.metadata.doi}
                    </div>
                  )}
                </div>
              </div>
            )}

            <div className="pt-2">
              <button
                onClick={() => onCreateNoteForNode(node)}
                className="w-full flex items-center justify-center space-x-2 py-2.5 px-3 rounded-lg bg-[rgba(212,175,55,0.12)] hover:bg-[rgba(212,175,55,0.2)] border border-[rgba(212,175,55,0.4)] text-[#F0C040] text-xs font-semibold tracking-wider transition-all shadow-[0_0_15px_rgba(212,175,55,0.1)]"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Inscribe in Research Papyrus</span>
              </button>
            </div>
          </>
        )}

        {activeTab === 'contradictions' && (
          <div className="space-y-3">
            <div className="text-xs text-[#9d8060] font-serif">
              Dialectical tensions, historic refutations, and contested assertions:
            </div>

            {contradictionsData?.critiques && contradictionsData.critiques.length > 0 ? (
              contradictionsData.critiques.map((item: any, idx: number) => (
                <div key={idx} className="p-3 bg-[rgba(185,28,28,0.12)] border border-[rgba(185,28,28,0.35)] rounded-lg space-y-1">
                  <div className="flex items-center space-x-1.5 text-[#f87171] text-xs font-semibold">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>Critique: {item.entity.name}</span>
                  </div>
                  <p className="text-xs text-[#E8D5A3] leading-relaxed font-serif">{item.reasoning}</p>
                </div>
              ))
            ) : (
              <div className="text-xs text-[#9d8060] italic p-3 bg-[#160b2c] rounded-lg border border-[rgba(212,175,55,0.15)] text-center">
                No active ideological contradictions registered in primary corpus.
              </div>
            )}

            {contradictionsData?.known_limitations && (
              <div className="mt-3">
                <div className="text-xs font-semibold text-[#D4AF37] uppercase tracking-widest mb-1.5">Recorded Boundaries</div>
                <ul className="text-xs text-[#E8D5A3] space-y-1.5 list-disc list-inside bg-[#160b2c] p-3 rounded-lg border border-[rgba(212,175,55,0.15)] font-serif">
                  {contradictionsData.known_limitations.map((lim: string, i: number) => (
                    <li key={i}>{lim}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {activeTab === 'discoveries' && (
          <div className="space-y-3">
            <div className="text-xs text-[#9d8060] font-serif">
              Autonomous cross-disciplinary candidate syntheses discovered by intelligence matrix:
            </div>

            {loadingDiscoveries ? (
              <div className="text-xs text-[#D4AF37] font-mono flex items-center space-x-2 py-4 justify-center">
                <Sparkles className="w-4 h-4 animate-spin text-[#D4AF37]" />
                <span>Interpreting ancient celestial cross-currents...</span>
              </div>
            ) : discoveredCandidates.length > 0 ? (
              discoveredCandidates.map((cand, idx) => (
                <div key={idx} className="p-3.5 bg-[#160b2c] rounded-lg border border-[rgba(212,175,55,0.3)] space-y-2 hover:border-[#D4AF37] hover:shadow-[0_0_15px_rgba(212,175,55,0.15)] transition-all">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#F0C040] font-display">{cand.target_node.name}</span>
                    <span className="text-[10px] font-mono text-[#D4AF37] bg-[rgba(212,175,55,0.1)] px-2 py-0.5 rounded border border-[rgba(212,175,55,0.25)]">
                      {Math.round(cand.confidence * 100)}% Conf
                    </span>
                  </div>

                  <div className="text-[11px] font-mono text-[#c084fc]">
                    [{cand.relation_type}] across {cand.target_node.domain}
                  </div>

                  <p className="text-xs text-[#E8D5A3] leading-relaxed bg-[#0a0806] p-2.5 rounded border border-[rgba(212,175,55,0.15)] font-serif">
                    {cand.reasoning}
                  </p>

                  <div className="text-[11px] text-[#9d8060]">
                    <span className="font-semibold text-[#D4AF37]">Unified Mathematics:</span> {cand.mathematical_similarity}
                  </div>

                  <div className="flex items-center justify-end space-x-2 pt-1">
                    <button
                      onClick={() => onNavigateToNode(cand.target_node.id)}
                      className="text-xs text-[#D4AF37] hover:text-[#F0C040] flex items-center space-x-1 font-semibold"
                    >
                      <span>Traverse Node</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <div className="text-xs text-[#9d8060] italic p-3 bg-[#160b2c] rounded-lg border border-[rgba(212,175,55,0.15)] text-center">
                No cross-domain connections exceeded the confidence threshold.
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
};
