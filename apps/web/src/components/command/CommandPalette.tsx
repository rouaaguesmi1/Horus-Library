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
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-20 bg-black/75 backdrop-blur-sm select-none">
      <div
        className="w-full max-w-2xl rounded-2xl overflow-hidden flex flex-col"
        style={{
          background: '#130a24',
          border: '1px solid rgba(212,175,55,0.3)',
          boxShadow: '0 0 40px rgba(212,175,55,0.2)',
        }}
      >
        {/* ── Search Bar ── */}
        <div
          className="p-4 flex items-center space-x-3 flex-shrink-0"
          style={{
            background: '#0d0a14',
            borderBottom: '1px solid rgba(212,175,55,0.25)',
          }}
        >
          <Search className="w-5 h-5 flex-shrink-0" style={{ color: '#D4AF37' }} />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Type a research question, concept, or command (e.g. 'transformers', 'entropy')..."
            className="flex-1 bg-transparent text-sm focus:outline-none"
            style={{
              color: '#E8D5A3',
            }}
            autoFocus
          />
          {query && (
            <button
              onClick={() => setQuery('')}
              className="p-1 rounded transition-colors duration-200"
              style={{ color: '#7a6040' }}
              onMouseEnter={(e) => (e.currentTarget.style.color = '#D4AF37')}
              onMouseLeave={(e) => (e.currentTarget.style.color = '#7a6040')}
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* ── Results / Suggestions ── */}
        <div
          className="max-h-96 overflow-y-auto p-4 space-y-4"
          style={{ background: '#0a0806' }}
        >
          {searching ? (
            /* Searching spinner */
            <div
              className="py-8 text-center text-xs font-mono flex items-center justify-center space-x-2"
              style={{ color: '#D4AF37' }}
            >
              <Sparkles className="w-4 h-4 animate-spin" />
              <span>Querying hybrid semantic &amp; citation index...</span>
            </div>
          ) : searchResults.length > 0 ? (
            /* Search results */
            <div className="space-y-2">
              {/* Section label */}
              <div
                className="text-[10px] font-mono uppercase tracking-widest pb-1"
                style={{ color: '#D4AF37' }}
              >
                ✦ Knowledge Graph Matches
              </div>

              {searchResults.map((item, idx) => (
                <div
                  key={idx}
                  onClick={() => {
                    onSelectNode(item.node);
                    onClose();
                  }}
                  className="p-3 rounded-lg cursor-pointer transition-all duration-200 space-y-1"
                  style={{
                    background: '#160b2c',
                    border: '1px solid rgba(212,175,55,0.1)',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.border = '1px solid rgba(212,175,55,0.4)';
                    e.currentTarget.style.boxShadow = '0 0 12px rgba(212,175,55,0.1)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.border = '1px solid rgba(212,175,55,0.1)';
                    e.currentTarget.style.boxShadow = 'none';
                  }}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold" style={{ color: '#E8D5A3' }}>
                      {item.node.name}
                    </span>
                    <span className="text-[10px] font-mono" style={{ color: '#c084fc' }}>
                      {item.node.domain}
                    </span>
                  </div>
                  <p className="text-[11px] line-clamp-1" style={{ color: '#7a6040' }}>
                    {item.node.description}
                  </p>
                  <div className="text-[10px] font-mono pt-0.5" style={{ color: '#D4AF37' }}>
                    Match: {item.match_reason}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            /* Suggestions / JARVIS launch */
            <div className="space-y-3">
              {/* JARVIS launch button when query is non-empty but no results yet */}
              {query.trim() && (
                <button
                  onClick={() => {
                    onTriggerAgent(query);
                    onClose();
                  }}
                  className="w-full flex items-center justify-between p-3 rounded-lg text-xs font-medium transition-all duration-200"
                  style={{
                    background: 'linear-gradient(135deg, rgba(146,64,14,0.5), rgba(88,28,135,0.5))',
                    border: '1px solid rgba(212,175,55,0.35)',
                    color: '#E8D5A3',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.boxShadow = '0 0 20px rgba(212,175,55,0.2)';
                    e.currentTarget.style.borderColor = 'rgba(212,175,55,0.6)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.boxShadow = 'none';
                    e.currentTarget.style.borderColor = 'rgba(212,175,55,0.35)';
                  }}
                >
                  <div className="flex items-center space-x-2">
                    <Sparkles className="w-4 h-4" style={{ color: '#D4AF37' }} />
                    <span>Launch JARVIS Agent Investigation on &ldquo;{query}&rdquo;</span>
                  </div>
                  <ArrowRight className="w-4 h-4" style={{ color: '#D4AF37' }} />
                </button>
              )}

              {/* Section label */}
              <div
                className="text-[10px] font-mono uppercase tracking-widest"
                style={{ color: '#D4AF37' }}
              >
                ✦ Quick JARVIS Research Inquiries
              </div>

              {/* Suggestion buttons */}
              <div className="grid grid-cols-1 gap-1.5">
                {suggestions.map((sug, i) => (
                  <button
                    key={i}
                    onClick={() => {
                      sug.action();
                      onClose();
                    }}
                    className="p-2.5 rounded-lg text-left text-xs flex items-center justify-between transition-all duration-200 group"
                    style={{
                      background: '#130a24',
                      border: '1px solid rgba(212,175,55,0.08)',
                      color: '#9d8060',
                      borderLeft: '3px solid transparent',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.color = '#E8D5A3';
                      e.currentTarget.style.borderLeft = '3px solid rgba(212,175,55,0.6)';
                      e.currentTarget.style.background = '#1a0d33';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.color = '#9d8060';
                      e.currentTarget.style.borderLeft = '3px solid transparent';
                      e.currentTarget.style.background = '#130a24';
                    }}
                  >
                    <span>{sug.label}</span>
                    <ArrowRight className="w-3.5 h-3.5 flex-shrink-0" style={{ color: '#5a4530' }} />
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
