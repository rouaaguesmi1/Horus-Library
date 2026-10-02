import React, { useState, useEffect } from 'react';
import { GitMerge, Sparkles, ArrowRight, Layers } from 'lucide-react';
import { CrossDomainBridge, GraphNode } from '../../lib/types';
import { api } from '../../lib/api';

interface CrossDomainBridgesProps {
  onSelectNode: (node: GraphNode) => void;
}

export const CrossDomainBridges: React.FC<CrossDomainBridgesProps> = ({ onSelectNode }) => {
  const [domainA, setDomainA] = useState<string>('Cognitive Science');
  const [domainB, setDomainB] = useState<string>('Deep Learning');
  const [bridges, setBridges] = useState<CrossDomainBridge[]>([]);
  const [loading, setLoading] = useState<boolean>(false);

  const availableDomains = [
    'Cognitive Science',
    'Deep Learning',
    'Cybernetics',
    'Mathematics',
    'Computer Science',
    'Information Theory',
    'Reinforcement Learning',
    'Neuroscience',
    'AI Agents'
  ];

  const handleDiscover = async () => {
    setLoading(true);
    try {
      const res = await api.findCrossDomainBridges(domainA, domainB);
      setBridges(res.bridges || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    handleDiscover();
  }, [domainA, domainB]);

  return (
    <div className="w-full h-full flex flex-col bg-[#090d16] text-slate-100 select-none overflow-hidden">
      {/* Header / Selector */}
      <div className="p-4 bg-[#0e1524] border-b border-[#1e293b] space-y-3">
        <div className="flex items-center space-x-2">
          <GitMerge className="w-4 h-4 text-cyan-400" />
          <h2 className="text-sm font-semibold text-slate-100">Cross-Domain Bridge Discovery Engine</h2>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <div className="flex-1 min-w-[200px]">
            <label className="text-[10px] font-mono uppercase text-slate-400 block mb-1">Academic Discipline (A)</label>
            <select
              value={domainA}
              onChange={(e) => setDomainA(e.target.value)}
              className="w-full bg-[#151e32] border border-[#1e293b] rounded px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
            >
              {availableDomains.map(d => (
                <option key={d} value={d} className="bg-[#0e1524]">{d}</option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-center p-2 rounded-full bg-cyan-950/40 border border-cyan-500/30 text-cyan-400 mt-4">
            <GitMerge className="w-4 h-4" />
          </div>

          <div className="flex-1 min-w-[200px]">
            <label className="text-[10px] font-mono uppercase text-slate-400 block mb-1">Academic Discipline (B)</label>
            <select
              value={domainB}
              onChange={(e) => setDomainB(e.target.value)}
              className="w-full bg-[#151e32] border border-[#1e293b] rounded px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
            >
              {availableDomains.map(d => (
                <option key={d} value={d} className="bg-[#0e1524]">{d}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Bridges List */}
      <div className="flex-1 overflow-y-auto p-6">
        {loading ? (
          <div className="w-full h-64 flex items-center justify-center text-cyan-400 font-mono text-xs">
            <Sparkles className="w-4 h-4 animate-spin mr-2" />
            <span>Scanning cross-disciplinary bridge entities...</span>
          </div>
        ) : bridges.length > 0 ? (
          <div className="max-w-4xl mx-auto space-y-4">
            <div className="text-xs text-slate-400 font-mono">
              Found {bridges.length} intermediary concepts and papers directly bridging {domainA} and {domainB}:
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {bridges.map((br, idx) => (
                <div
                  key={idx}
                  onClick={() => onSelectNode(br.bridge_node)}
                  className="p-4 rounded-xl bg-[#0e1524] hover:bg-[#131b2e] border border-[#1e293b] hover:border-cyan-500/40 transition-all cursor-pointer shadow-lg space-y-2.5"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="text-[10px] font-mono text-cyan-400 bg-cyan-950 px-2 py-0.5 rounded border border-cyan-800">
                        Bridge Entity #{idx + 1}
                      </span>
                      <h3 className="text-sm font-bold text-slate-100 mt-1 hover:text-cyan-300">
                        {br.bridge_node.name}
                      </h3>
                    </div>
                    <span className="text-xs font-mono text-purple-400">
                      {br.bridge_node.temporal_anchor || 'N/A'}
                    </span>
                  </div>

                  <p className="text-xs text-slate-400 line-clamp-2 leading-relaxed">
                    {br.bridge_node.description}
                  </p>

                  <div className="pt-2 border-t border-[#1e293b] space-y-1.5 text-[11px]">
                    <div className="text-slate-400">
                      <span className="text-cyan-400 font-medium">Linked to {domainA}: </span>
                      {br.connected_domain_a.join(', ')}
                    </div>
                    <div className="text-slate-400">
                      <span className="text-purple-400 font-medium">Linked to {domainB}: </span>
                      {br.connected_domain_b.join(', ')}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="max-w-md mx-auto p-6 bg-[#0e1524] border border-[#1e293b] rounded-xl text-center space-y-2 mt-8">
            <Layers className="w-8 h-8 text-slate-600 mx-auto" />
            <h3 className="text-sm font-semibold text-slate-200">No Direct Bridges Found</h3>
            <p className="text-xs text-slate-400">
              No single node directly connects these two fields. Try expanding the query using the Research Pathfinder to trace multi-hop lineages.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
