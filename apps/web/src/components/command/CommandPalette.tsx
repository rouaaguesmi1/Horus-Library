import React, { useState, useEffect } from 'react';
import { Search, Sparkles, X, ArrowRight, BookOpen, Compass, GitMerge, FileText } from 'lucide-react';
import { GraphNode } from '../../lib/types';
import { api } from '../../lib/api';

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectNode: (node: GraphNode) => void;
  onTriggerAgent: (query: string) => void;
  onTriggerPath: (sourceId: string, targetId: string) => void;
  onTriggerBridges: (domainA: string, domainB: string) => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  isOpen,
  onClose,
  onSelectNode,
  onTriggerAgent,
  onTriggerPath,
  onTriggerBridges
}) => {
  const [query, setQuery] = useState<string>('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [searching, setSearching] = useState<boolean>(false);

  // Quick prompt suggestions
  const suggestions = [
    { label: "Trace path from Cybernetics to AI Agents", action: () => onTriggerPath('field:cybernetics', 'concept:ai_agent') },
    { label: "Show intellectual path: Attention to Transformers", action: () => onTriggerPath('cog:selective_attention', 'paper:vaswani_2017') },
    { label: "Bridges between Cognitive Science & Deep Learning", action: () => onTriggerBridges('Cognitive Science', 'Deep Learning') },
    { label: "Bridges between Cybernetics & Reinforcement Learning", action: () => onTriggerBridges('Cybernetics', 'Machine Learning') },
    { label: "Investigate: How backpropagation overcame XOR barrier", action: () => onTriggerAgent("How backpropagation overcame the Minsky-Papert XOR barrier") },
    { label: "Investigate: Mathematical roots of Transformers", action: () => onTriggerAgent("Mathematical foundations and roots of transformers") }
  ];

  useEffect(() => {
    if (!query.trim()) {
      setSearchResults([]);
      return;
    }

    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await api.searchHybrid(query);
        setSearchResults(res.results || []);
      } catch (e) {
        console.error(e);
      } finally {
        setSearching(false);
      }
    }, 200);

    return () => clearTimeout(timer);
  }, [query]);

  // Handle escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-20 bg-black/75 backdrop-blur-md select-none">
      <div className="w-full max-w-2xl bg-[#130a24] rounded-2xl border border-[rgba(212,175,55,0.35)] shadow-[0_0_50px_rgba(212,175,55,0.18)] overflow-hidden flex flex-col animate-fade-in">
        {/* Search Bar Input */}
        <div className="p-4 border-b border-[rgba(212,175,55,0.2)] flex items-center space-x-3 bg-[#0d0a14]">
          <Search className="w-5 h-5 text-[#D4AF37]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Inscribe a question, concept, or theorem (e.g. 'transformers', 'entropy')..."
            className="flex-1 bg-transparent text-sm text-[#E8D5A3] placeholder-[#7a6040] focus:outline-none font-serif"
            autoFocus
          />
          {query && (
            <button onClick={() => setQuery('')} className="p-1 hover:bg-[#1e0f3a] rounded text-[#9d8060] hover:text-[#E8D5A3]">
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Results / Suggestions */}
        <div className="max-h-96 overflow-y-auto p-4 space-y-4 bg-[#0a0806]">
          {searching ? (
            <div className="py-8 text-center text-xs text-[#D4AF37] font-mono flex items-center justify-center space-x-2">
              <Sparkles className="w-4 h-4 animate-spin text-[#D4AF37]" />
              <span>Scanning hybrid semantic and citation scrolls...</span>
            </div>
          ) : searchResults.length > 0 ? (
            <div className="space-y-2">
              <div className="text-[10px] font-mono uppercase tracking-widest text-[#D4AF37]">Knowledge Matrix Matches</div>
              {searchResults.map((item, idx) => (
                <div
                  key={idx}
                  onClick={() => {
                    onSelectNode(item.node);
                    onClose();
                  }}
                  className="p-3 rounded-lg bg-[#160b2c] hover:bg-[#1f0f3d] border border-[rgba(212,175,55,0.18)] hover:border-[#D4AF37] cursor-pointer transition-all space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#E8D5A3] hover:text-[#F0C040] font-display">
                      {item.node.name}
                    </span>
                    <span className="text-[10px] font-mono text-[#c084fc]">
                      {item.node.domain}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#9d8060] line-clamp-1 font-serif">{item.node.description}</p>
                  <div className="text-[10px] font-mono text-[#D4AF37] pt-0.5">
                    Affinity: {item.match_reason}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-3">
              {query.trim() && (
                <button
                  onClick={() => {
                    onTriggerAgent(query);
                    onClose();
                  }}
                  className="w-full flex items-center justify-between p-3 rounded-lg bg-[rgba(212,175,55,0.1)] border border-[rgba(212,175,55,0.35)] text-[#F0C040] text-xs font-semibold hover:bg-[rgba(212,175,55,0.18)] transition-all shadow-[0_0_12px_rgba(212,175,55,0.1)]"
                >
                  <div className="flex items-center space-x-2">
                    <Sparkles className="w-4 h-4 text-[#D4AF37]" />
                    <span>Launch Horus Autonomous Synthesis on "{query}"</span>
                  </div>
                  <ArrowRight className="w-4 h-4 text-[#D4AF37]" />
                </button>
              )}

              <div className="text-[10px] font-mono uppercase tracking-widest text-[#D4AF37]">Sacred Research Inquiries</div>
              <div className="grid grid-cols-1 gap-2">
                {suggestions.map((sug, i) => (
                  <button
                    key={i}
                    onClick={() => {
                      sug.action();
                      onClose();
                    }}
                    className="p-2.5 rounded-lg bg-[#160b2c] hover:bg-[#1e0f3a] text-left text-xs text-[#E8D5A3] hover:text-[#F0C040] border border-[rgba(212,175,55,0.15)] hover:border-[rgba(212,175,55,0.4)] transition-all flex items-center justify-between font-serif"
                  >
                    <span>{sug.label}</span>
                    <ArrowRight className="w-3.5 h-3.5 text-[#9d8060]" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
