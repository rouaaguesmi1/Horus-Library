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
    <div className="w-full h-full flex flex-col bg-[#0a0806] text-[#E8D5A3] select-none overflow-hidden">
      {/* Header / Selector */}
      <div className="p-4 bg-[#0d0a14] border-b border-[rgba(212,175,55,0.2)] space-y-3 shadow-[0_4px_20px_rgba(0,0,0,0.5)]">
        <div className="flex items-center space-x-2">
          <GitMerge className="w-4 h-4 text-[#D4AF37]" />
          <h2 className="text-xs font-bold uppercase tracking-widest text-[#D4AF37] font-display">
            Cross-Disciplinary Bridge Matrix
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <div className="flex-1 min-w-[200px]">
            <label className="text-[10px] font-mono uppercase text-[#9d8060] block mb-1">Discipline Realm (A)</label>
            <select
              value={domainA}
              onChange={(e) => setDomainA(e.target.value)}
              className="w-full bg-[#160b2c] border border-[rgba(212,175,55,0.25)] rounded-lg px-3 py-1.5 text-xs text-[#E8D5A3] focus:border-[#D4AF37] cursor-pointer"
            >
              {availableDomains.map(d => (
                <option key={d} value={d} className="bg-[#10071e]">{d}</option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-center p-2 rounded-full bg-[rgba(212,175,55,0.1)] border border-[rgba(212,175,55,0.4)] text-[#D4AF37] mt-4 shadow-[0_0_12px_rgba(212,175,55,0.2)]">
            <GitMerge className="w-4 h-4" />
          </div>

          <div className="flex-1 min-w-[200px]">
            <label className="text-[10px] font-mono uppercase text-[#9d8060] block mb-1">Discipline Realm (B)</label>
            <select
              value={domainB}
              onChange={(e) => setDomainB(e.target.value)}
              className="w-full bg-[#160b2c] border border-[rgba(212,175,55,0.25)] rounded-lg px-3 py-1.5 text-xs text-[#E8D5A3] focus:border-[#D4AF37] cursor-pointer"
            >
              {availableDomains.map(d => (
                <option key={d} value={d} className="bg-[#10071e]">{d}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Bridges List */}
      <div className="flex-1 overflow-y-auto p-6">
        {loading ? (
          <div className="w-full h-64 flex items-center justify-center text-[#D4AF37] font-mono text-xs">
            <Sparkles className="w-4 h-4 animate-spin mr-2 text-[#D4AF37]" />
            <span className="tracking-widest uppercase">Aligning conceptual pyramids...</span>
          </div>
        ) : bridges.length > 0 ? (
          <div className="max-w-4xl mx-auto space-y-4">
            <div className="text-xs text-[#9d8060] font-serif">
              Identified {bridges.length} intermediary concepts and breakthroughs bridging {domainA} and {domainB}:
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {bridges.map((br, idx) => (
                <div
                  key={idx}
                  onClick={() => onSelectNode(br.bridge_node)}
                  className="p-4 rounded-xl bg-[#130a24] hover:bg-[#1a0d33] border border-[rgba(212,175,55,0.18)] hover:border-[#D4AF37] hover:shadow-[0_0_20px_rgba(212,175,55,0.15)] transition-all cursor-pointer shadow-lg space-y-2.5 animate-fade-in"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="text-[10px] font-mono text-[#D4AF37] bg-[rgba(212,175,55,0.1)] px-2 py-0.5 rounded border border-[rgba(212,175,55,0.25)]">
                        Sacred Conduit #{idx + 1}
                      </span>
                      <h3 className="text-sm font-bold text-[#E8D5A3] mt-1.5 hover:text-[#F0C040] font-display">
                        {br.bridge_node.name}
                      </h3>
                    </div>
                    <span className="text-xs font-mono text-[#c084fc]">
                      {br.bridge_node.temporal_anchor || 'N/A'}
                    </span>
                  </div>

                  <p className="text-xs text-[#B8A070] line-clamp-2 leading-relaxed font-serif">
                    {br.bridge_node.description}
                  </p>

                  <div className="pt-2 border-t border-[rgba(212,175,55,0.15)] space-y-1.5 text-[11px] font-mono">
                    <div className="text-[#9d8060]">
                      <span className="text-[#D4AF37] font-semibold">Tether to {domainA}: </span>
                      <span className="text-[#E8D5A3]">{br.connected_domain_a.join(', ')}</span>
                    </div>
                    <div className="text-[#9d8060]">
                      <span className="text-[#c084fc] font-semibold">Tether to {domainB}: </span>
                      <span className="text-[#E8D5A3]">{br.connected_domain_b.join(', ')}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="max-w-md mx-auto p-6 bg-[#130a24] border border-[rgba(212,175,55,0.2)] rounded-xl text-center space-y-2 mt-8 shadow-xl">
            <Layers className="w-8 h-8 text-[#9d8060] mx-auto" />
            <h3 className="text-sm font-bold uppercase tracking-wider text-[#D4AF37] font-display">No Direct Conduit Found</h3>
            <p className="text-xs text-[#9d8060] font-serif leading-relaxed">
              No singular concept establishes a direct link between these two paradigms. Deploy the Research Pathfinder to chart an extended multi-hop lineage.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
