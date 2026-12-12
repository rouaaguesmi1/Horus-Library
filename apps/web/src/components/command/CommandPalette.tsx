import React, { useState, useEffect, useMemo, useRef } from 'react';
import { X, CornerDownLeft, Compass, Landmark } from 'lucide-react';
import { GraphNode } from '../../lib/types';
import { api } from '../../lib/api';
import { EyeOfHorus } from '../brand/EyeOfHorus';
import { ThothSeal } from '../brand/primitives';

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectNode: (node: GraphNode) => void;
  onTriggerAgent: (query: string) => void;
  onTriggerPath: (sourceId: string, targetId: string) => void;
  onTriggerBridges: (domainA: string, domainB: string) => void;
}

interface Entry {
  key: string;
  group: string;
  icon: React.ReactNode;
  label: React.ReactNode;
  detail?: React.ReactNode;
  run: () => void;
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
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLUListElement>(null);
  const searchSeq = useRef(0);

  useEffect(() => {
    if (!isOpen) return;
    setActive(0);
  }, [isOpen]);

  useEffect(() => {
    if (!query.trim()) {
      setSearchResults([]);
      setSearching(false);
      return;
    }
    const seq = ++searchSeq.current;
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await api.searchHybrid(query);
        if (seq === searchSeq.current) setSearchResults(res.results || []);
      } catch (e) {
        console.error(e);
      } finally {
        if (seq === searchSeq.current) setSearching(false);
      }
    }, 200);
    return () => clearTimeout(timer);
  }, [query]);

  const entries: Entry[] = useMemo(() => {
    const list: Entry[] = [];
    const q = query.trim();
    if (q) {
      list.push({
        key: 'thoth',
        group: 'Consult',
        icon: <ThothSeal size={22} />,
        label: <>Ask Thoth: <span className="italic">&ldquo;{q}&rdquo;</span></>,
        detail: 'Investigates the archive and the open literature, then explains what it found',
        run: () => onTriggerAgent(q),
      });
      searchResults.forEach((item, idx) => list.push({
        key: `r-${item.node?.id || idx}`,
        group: 'In the archive',
        icon: <span className="w-1.5 h-1.5 rounded-full bg-gold-divine shadow-[0_0_6px_rgba(230,201,121,0.7)] mx-2" />,
        label: <>{item.node.name}<span className="telemetry text-knowledge-lavender ml-2">{item.node.domain}</span></>,
        detail: item.match_reason ? `${item.match_reason} · ${item.node.description || ''}` : item.node.description,
        run: () => onSelectNode(item.node),
      }));
    } else {
      const lineage = <Compass className="w-4 h-4 text-gold-ancient" />;
      const bridge = <Landmark className="w-4 h-4 text-gold-ancient" />;
      const thoth = <ThothSeal size={22} />;
      list.push(
        { key: 's1', group: 'Lineages', icon: lineage, label: 'Trace Cybernetics to AI Agents', run: () => onTriggerPath('field:cybernetics', 'concept:ai_agent') },
        { key: 's2', group: 'Lineages', icon: lineage, label: 'Trace selective attention to the Transformer', run: () => onTriggerPath('cog:selective_attention', 'paper:vaswani_2017') },
        { key: 's3', group: 'Bridges', icon: bridge, label: 'Bridges between Cognitive Science and Deep Learning', run: () => onTriggerBridges('Cognitive Science', 'Deep Learning') },
        { key: 's4', group: 'Bridges', icon: bridge, label: 'Bridges between Cybernetics and Reinforcement Learning', run: () => onTriggerBridges('Cybernetics', 'Reinforcement Learning') },
        { key: 's5', group: 'Ask Thoth', icon: thoth, label: 'How did backpropagation overcome the XOR barrier?', run: () => onTriggerAgent('How backpropagation overcame the Minsky-Papert XOR barrier') },
        { key: 's6', group: 'Ask Thoth', icon: thoth, label: 'What are the mathematical roots of the Transformer?', run: () => onTriggerAgent('Mathematical foundations and roots of transformers') },
      );
    }
    return list;
  }, [query, searchResults, onTriggerAgent, onSelectNode, onTriggerPath, onTriggerBridges]);

  useEffect(() => { setActive(0); }, [entries.length, query]);

  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  // Escape closes, wherever the focus is
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const choose = (entry?: Entry) => {
    if (!entry) return;
    entry.run();
    onClose();
  };

  const onInputKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive(a => Math.min(entries.length - 1, a + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(a => Math.max(0, a - 1)); }
    else if (e.key === 'Enter') { e.preventDefault(); choose(entries[active]); }
  };

  let lastGroup = '';

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4 animate-fade-in"
      style={{ background: 'radial-gradient(ellipse at 50% 30%, rgba(19,11,32,0.78), rgba(5,3,11,0.92))', backdropFilter: 'blur(6px)' }}
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
      role="dialog"
      aria-modal="true"
      aria-label="Consult the archive"
    >
      <div className="w-full max-w-2xl surface-deep rounded-[28px] border border-temple-lineStrong shadow-chamber overflow-hidden flex flex-col">
        <div className="px-6 pt-5 pb-4 flex items-center gap-4 border-b border-temple-line">
          <EyeOfHorus size={30} illuminate={searching ? 'working' : true} glow={false} />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onInputKey}
            placeholder="Consult the archive: a concept, a paper, a question…"
            aria-label="Search the archive or ask Thoth"
            aria-controls="palette-list"
            aria-activedescendant={entries[active] ? `palette-${entries[active].key}` : undefined}
            className="flex-1 bg-transparent editorial text-xl text-ink placeholder:text-ink-faint focus:outline-none"
            autoFocus
          />
          {query && (
            <button onClick={() => setQuery('')} aria-label="Clear" className="btn-seal btn-seal--sm">
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <ul id="palette-list" ref={listRef} role="listbox" className="max-h-[52vh] overflow-y-auto px-3 py-3">
          {entries.map((entry, i) => {
            const header = entry.group !== lastGroup ? entry.group : null;
            lastGroup = entry.group;
            const isActive = i === active;
            return (
              <React.Fragment key={entry.key}>
                {header && <li role="presentation" className="chamber-eyebrow px-3 pt-3 pb-1.5">{header}</li>}
                <li
                  id={`palette-${entry.key}`}
                  role="option"
                  aria-selected={isActive}
                  data-index={i}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => choose(entry)}
                  className={`relative flex items-center gap-3 px-3 py-2.5 rounded-2xl cursor-pointer transition-colors duration-200 ${isActive ? 'bg-[rgba(230,201,121,0.07)]' : ''}`}
                >
                  {isActive && <span className="absolute left-0 top-3 bottom-3 w-px bg-gradient-to-b from-transparent via-gold-divine to-transparent" aria-hidden="true" />}
                  <span className="w-6 flex justify-center flex-shrink-0">{entry.icon}</span>
                  <span className="min-w-0 flex-1">
                    <span className={`block editorial text-[17px] leading-snug truncate ${isActive ? 'text-gold-light' : 'text-ink'}`}>{entry.label}</span>
                    {entry.detail && <span className="block text-xs text-ink-faint line-clamp-1">{entry.detail}</span>}
                  </span>
                  {isActive && <CornerDownLeft className="w-3.5 h-3.5 text-ink-faint flex-shrink-0" aria-hidden="true" />}
                </li>
              </React.Fragment>
            );
          })}
          {query.trim() && !searching && searchResults.length === 0 && (
            <li role="presentation" className="px-3 pt-3 editorial italic text-ink-faint">Nothing in the archive matches yet. Thoth can search the open literature.</li>
          )}
          {searching && <li role="presentation" className="px-3 pt-3 telemetry text-ink-faint">Searching meaning and citations…</li>}
        </ul>

        <div className="px-6 py-2.5 border-t border-temple-line telemetry text-ink-faint flex gap-5">
          <span>↑↓ move</span><span>↵ choose</span><span>esc close</span>
        </div>
      </div>
    </div>
  );
};
