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
  const [activeTab, setActiveTab] = useState<'overview' | 'connections' | 'contradictions' | 'discoveries'>('overview');
  const [contradictionsData, setContradictionsData] = useState<any>(null);
  const [discoveredCandidates, setDiscoveredCandidates] = useState<CandidateConnection[]>([]);
  const [loadingDiscoveries, setLoadingDiscoveries] = useState<boolean>(false);
  const [feedbackSuccess, setFeedbackSuccess] = useState<string | null>(null);

  // Fetch contradictions & candidates when node changes
  useEffect(() => {
    if (!node) return;

    // Load contradictions
    api.getContradictions(node.id).then(data => {
      setContradictionsData(data);
    }).catch(err => console.error(err));

    // Load AI discoveries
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
      <aside className="w-96 h-full bg-[#0e1524] border-l border-[#1e293b] p-6 flex flex-col items-center justify-center text-center text-slate-500">
        <Info className="w-10 h-10 mb-3 text-slate-600" />
        <h3 className="text-sm font-medium text-slate-300">Intelligence Inspector</h3>
        <p className="text-xs mt-1 text-slate-500 max-w-xs">
          Select any node or relationship in the knowledge graph to inspect primary evidence, mathematical roots, and AI discoveries.
        </p>
      </aside>
    );
  }

  // Edge Inspection View ("Why is this related?")
  if (selectedEdge) {
    return (
      <aside className="w-96 h-full bg-[#0e1524] border-l border-[#1e293b] flex flex-col z-20 select-text">
        <div className="p-4 border-b border-[#1e293b] flex items-center justify-between bg-[#151e32]">
          <div className="flex items-center space-x-2">
            <GitBranch className="w-4 h-4 text-cyan-400" />
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-200">Relationship Inspector</h2>
          </div>
          <button onClick={onClose} className="p-1 rounded hover:bg-[#1e293b] text-slate-400">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 flex-1 overflow-y-auto space-y-4">
          <div>
            <div className="text-[10px] font-mono text-cyan-400 uppercase tracking-wider">Relationship Type</div>
            <div className="text-base font-bold text-white mt-0.5">{selectedEdge.relation}</div>
          </div>

          <div className="p-3 bg-[#151e32] rounded-lg border border-[#1e293b] space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400">Epistemic Status:</span>
              <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-semibold ${
                selectedEdge.epistemic_status === 'VERIFIED' ? 'badge-verified' :
                selectedEdge.epistemic_status === 'HYPOTHESIS' ? 'badge-hypothesis' : 'badge-inferred'
              }`}>
                {selectedEdge.epistemic_status}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400">Confidence Score:</span>
              <span className="font-mono text-cyan-400 font-semibold">{Math.round(selectedEdge.confidence * 100)}%</span>
            </div>
          </div>

          <div>
            <div className="text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1">Evidentiary Reasoning</div>
            <p className="text-xs text-slate-300 bg-[#090d16] p-3 rounded border border-[#1e293b] leading-relaxed">
              {selectedEdge.reasoning || "Direct citation or established conceptual lineage in peer-reviewed literature."}
            </p>
          </div>

          {/* Human-in-the-Loop Controls */}
          <div className="pt-2 border-t border-[#1e293b] space-y-2">
            <div className="text-xs font-medium text-slate-400">Human-In-The-Loop Verification:</div>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => {
                  api.submitFeedback(selectedEdge.id, 'ACCEPT');
                  setFeedbackSuccess('Connection verified and accepted!');
                }}
                className="flex items-center justify-center space-x-1.5 py-1.5 px-3 rounded bg-emerald-950/60 hover:bg-emerald-900/70 border border-emerald-500/40 text-emerald-300 text-xs font-medium transition-colors"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Accept Edge</span>
              </button>
              <button
                onClick={() => {
                  api.submitFeedback(selectedEdge.id, 'REJECT');
                  setFeedbackSuccess('Connection rejected and down-ranked.');
                }}
                className="flex items-center justify-center space-x-1.5 py-1.5 px-3 rounded bg-rose-950/60 hover:bg-rose-900/70 border border-rose-500/40 text-rose-300 text-xs font-medium transition-colors"
              >
                <ThumbsDown className="w-3.5 h-3.5" />
                <span>Reject Edge</span>
              </button>
            </div>
            {feedbackSuccess && (
              <div className="text-[11px] text-emerald-400 font-mono mt-1 text-center">
                {feedbackSuccess}
              </div>
            )}
          </div>
        </div>
      </aside>
    );
  }

  if (!node) return null;

  return (
    <aside className="w-96 h-full bg-[#0e1524] border-l border-[#1e293b] flex flex-col z-20 select-text">
      {/* Header */}
      <div className="p-4 border-b border-[#1e293b] bg-[#151e32]">
        <div className="flex items-start justify-between">
          <div className="space-y-1">
            <div className="flex items-center space-x-2">
              <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-semibold ${
                node.epistemic_status === 'VERIFIED' ? 'badge-verified' :
                node.epistemic_status === 'HYPOTHESIS' ? 'badge-hypothesis' : 'badge-inferred'
              }`}>
                {node.epistemic_status}
              </span>
              <span className="text-[10px] font-mono text-slate-400 bg-slate-900 px-1.5 py-0.5 rounded border border-slate-800">
                {node.type}
              </span>
            </div>
            <h2 className="text-base font-bold text-slate-100 leading-snug">{node.name}</h2>
          </div>
          <button onClick={onClose} className="p-1 rounded hover:bg-[#1e293b] text-slate-400">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center space-x-4 mt-3 text-xs text-slate-400">
          {node.temporal_anchor && (
            <span className="flex items-center space-x-1 font-mono text-cyan-400">
              <Calendar className="w-3 h-3" />
              <span>{node.temporal_anchor}</span>
            </span>
          )}
          <span className="flex items-center space-x-1">
            <Layers className="w-3 h-3 text-purple-400" />
            <span>{node.domain}</span>
          </span>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-[#1e293b] bg-[#090d16] text-xs font-medium">
        <button
          onClick={() => setActiveTab('overview')}
          className={`flex-1 py-2 text-center border-b-2 transition-colors ${
            activeTab === 'overview' ? 'border-cyan-400 text-cyan-300' : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          Overview
        </button>
        <button
          onClick={() => setActiveTab('contradictions')}
          className={`flex-1 py-2 text-center border-b-2 transition-colors ${
            activeTab === 'contradictions' ? 'border-cyan-400 text-cyan-300' : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          Debates
        </button>
        <button
          onClick={() => setActiveTab('discoveries')}
          className={`flex-1 py-2 text-center border-b-2 transition-colors ${
            activeTab === 'discoveries' ? 'border-cyan-400 text-cyan-300' : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          AI Discoveries
        </button>
      </div>

      {/* Content Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {activeTab === 'overview' && (
          <>
            <div>
              <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1">Description</div>
              <p className="text-xs text-slate-300 leading-relaxed bg-[#151e32] p-3 rounded border border-[#1e293b]">
                {node.description}
              </p>
            </div>

            {node.subfields && node.subfields.length > 0 && (
              <div>
                <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">Subfields & Concepts</div>
                <div className="flex flex-wrap gap-1.5">
                  {node.subfields.map(sf => (
                    <span key={sf} className="px-2 py-0.5 bg-[#151e32] text-slate-300 text-[11px] rounded border border-[#1e293b]">
                      {sf}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {node.metadata && Object.keys(node.metadata).length > 0 && (
              <div>
                <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">Provenance & Metadata</div>
                <div className="bg-[#151e32] p-3 rounded border border-[#1e293b] space-y-1.5 text-xs">
                  {node.metadata.authors && (
                    <div className="text-slate-300">
                      <span className="text-slate-400">Authors:</span> {Array.isArray(node.metadata.authors) ? node.metadata.authors.join(', ') : node.metadata.authors}
                    </div>
                  )}
                  {node.metadata.venue && (
                    <div className="text-slate-300">
                      <span className="text-slate-400">Venue:</span> {node.metadata.venue}
                    </div>
                  )}
                  {node.metadata.arxiv_id && (
                    <div className="text-cyan-400 font-mono">
                      <span className="text-slate-400">arXiv:</span> {node.metadata.arxiv_id}
                    </div>
                  )}
                </div>
              </div>
            )}

            <div className="pt-2">
              <button
                onClick={() => onCreateNoteForNode(node)}
                className="w-full flex items-center justify-center space-x-2 py-2 px-3 rounded bg-cyan-950/60 hover:bg-cyan-900/70 border border-cyan-500/40 text-cyan-300 text-xs font-medium transition-colors"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Open in Research Notebook</span>
              </button>
            </div>
          </>
        )}

        {activeTab === 'contradictions' && (
          <div className="space-y-3">
            <div className="text-xs text-slate-400">
              Scientific disagreement, critiques, and theoretical counter-positions:
            </div>

            {contradictionsData?.critiques && contradictionsData.critiques.length > 0 ? (
              contradictionsData.critiques.map((item: any, idx: number) => (
                <div key={idx} className="p-3 bg-amber-950/20 border border-amber-500/30 rounded-lg space-y-1">
                  <div className="flex items-center space-x-1.5 text-amber-400 text-xs font-semibold">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>Critique: {item.entity.name}</span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">{item.reasoning}</p>
                </div>
              ))
            ) : (
              <div className="text-xs text-slate-500 italic p-3 bg-[#151e32] rounded border border-[#1e293b]">
                No explicit contradictions or direct refutations recorded in primary graph.
              </div>
            )}

            {contradictionsData?.known_limitations && (
              <div className="mt-3">
                <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">Documented Limitations</div>
                <ul className="text-xs text-slate-300 space-y-1.5 list-disc list-inside bg-[#151e32] p-3 rounded border border-[#1e293b]">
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
            <div className="text-xs text-slate-400">
              Autonomous cross-domain candidate connections discovered by AI reasoning:
            </div>

            {loadingDiscoveries ? (
              <div className="text-xs text-cyan-400 font-mono flex items-center space-x-2 py-4 justify-center">
                <Sparkles className="w-4 h-4 animate-spin" />
                <span>Reasoning across domains...</span>
              </div>
            ) : discoveredCandidates.length > 0 ? (
              discoveredCandidates.map((cand, idx) => (
                <div key={idx} className="p-3 bg-[#151e32] rounded-lg border border-cyan-500/30 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-cyan-300">{cand.target_node.name}</span>
                    <span className="text-[10px] font-mono text-cyan-400 bg-cyan-950 px-1.5 py-0.5 rounded border border-cyan-800">
                      {Math.round(cand.confidence * 100)}% Conf
                    </span>
                  </div>

                  <div className="text-[11px] font-mono text-purple-400">
                    [{cand.relation_type}] across {cand.target_node.domain}
                  </div>

                  <p className="text-xs text-slate-300 leading-relaxed bg-[#090d16] p-2 rounded">
                    {cand.reasoning}
                  </p>

                  <div className="text-[11px] text-slate-400">
                    <span className="font-semibold text-slate-300">Shared Mathematics:</span> {cand.mathematical_similarity}
                  </div>

                  <div className="flex items-center justify-end space-x-2 pt-1">
                    <button
                      onClick={() => onNavigateToNode(cand.target_node.id)}
                      className="text-xs text-cyan-400 hover:text-cyan-300 flex items-center space-x-1"
                    >
                      <span>Inspect Node</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <div className="text-xs text-slate-500 italic p-3 bg-[#151e32] rounded border border-[#1e293b]">
                No candidate cross-domain connections exceeded the 0.55 confidence threshold.
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
};
