import React from 'react';
import { Orbit, ScrollText, Compass, Landmark, Feather, BookOpenText, Wheat, Search, LucideIcon } from 'lucide-react';
import { EyeOfHorus } from '../brand/EyeOfHorus';
import { ThothSeal } from '../brand/primitives';

export type AppMode = 'graph' | 'timeline' | 'pathfinder' | 'bridges' | 'notes' | 'split' | 'harvester';

interface NavbarProps {
  currentMode: AppMode;
  onSelectMode: (mode: AppMode) => void;
  onOpenCommand: () => void;
  onOpenAgent: () => void;
  totalNodes: number;
  totalEdges: number;
  thothWorking?: boolean;
}

/** The seven chambers of the temple. */
const CHAMBERS: Array<{ mode: AppMode; label: string; chamber: string; key?: string; Icon: LucideIcon }> = [
  { mode: 'graph', label: 'Graph', chamber: 'The Living Cosmos', key: 'G', Icon: Orbit },
  { mode: 'timeline', label: 'Timeline', chamber: 'The Chronicle', key: 'T', Icon: ScrollText },
  { mode: 'pathfinder', label: 'Pathfinder', chamber: 'The Hidden Route', key: 'P', Icon: Compass },
  { mode: 'bridges', label: 'Bridges', chamber: 'The Bridge Observatory', key: 'B', Icon: Landmark },
  { mode: 'notes', label: 'Notes', chamber: 'The Scriptorium of Thoth', key: 'N', Icon: Feather },
  { mode: 'split', label: 'Reader', chamber: 'The Reading Room', Icon: BookOpenText },
  { mode: 'harvester', label: 'Harvester', chamber: 'The Harvesting Observatory', Icon: Wheat },
];

export const Navbar: React.FC<NavbarProps> = ({
  currentMode,
  onSelectMode,
  onOpenCommand,
  onOpenAgent,
  totalNodes,
  totalEdges,
  thothWorking = false,
}) => (
  <header className="relative z-30 h-16 flex items-center justify-between gap-4 px-5 select-none surface-deep border-b border-temple-line">
    {/* a hairline of light along the lintel */}
    <span className="absolute left-0 right-0 bottom-[-1px] h-px pointer-events-none" style={{ background: 'linear-gradient(90deg, transparent, rgba(230,201,121,0.45), transparent)' }} />

    {/* ── Brand mark ─────────────────────────────────────────────── */}
    <div className="flex items-center gap-3 min-w-0" title="Horus Library: the Eye That Remembers">
      <EyeOfHorus size={46} />
      <div className="leading-none min-w-0 hidden sm:block">
        <div className="gold-shimmer whitespace-nowrap" style={{ fontFamily: "'Cinzel Decorative', 'Cinzel', serif", fontSize: 15, fontWeight: 700, letterSpacing: '0.2em' }}>
          HORUS LIBRARY
        </div>
        <div className="mt-1.5 flex items-center gap-2 text-[9px] tracking-[0.28em] uppercase text-ink-faint whitespace-nowrap">
          <span className="hidden md:inline">The Eye That Remembers</span>
          <span className="telemetry normal-case tracking-normal text-ink-faint hidden lg:inline">
            <span className="text-gold-ancient">{totalNodes}</span> entities · <span className="text-gold-ancient">{totalEdges}</span> links
          </span>
        </div>
      </div>
    </div>

    {/* ── Chambers ───────────────────────────────────────────────── */}
    <nav className="flex items-center gap-0.5 xl:gap-1" aria-label="Chambers">
      {CHAMBERS.map(({ mode, label, chamber, key, Icon }) => {
        const active = currentMode === mode;
        return (
          <button
            key={mode}
            onClick={() => onSelectMode(mode)}
            aria-current={active ? 'page' : undefined}
            title={`${chamber}${key ? ` (${key})` : ''}`}
            className={`group relative flex flex-col items-center justify-center px-2.5 xl:px-3.5 h-12 rounded-full transition-colors duration-500 ${active ? 'text-gold-light' : 'text-ink-faint hover:text-ink'}`}
          >
            {/* light pooling behind the active door */}
            <span
              className="absolute inset-x-1 inset-y-1 rounded-full transition-opacity duration-700 pointer-events-none"
              style={{ opacity: active ? 1 : 0, background: 'radial-gradient(ellipse at 50% 100%, rgba(230,201,121,0.2), transparent 70%)' }}
            />
            <span className="relative flex items-center gap-1.5">
              <Icon className="w-[15px] h-[15px]" strokeWidth={1.5} />
              <span className="hidden lg:inline text-[12px] tracking-[0.06em]">{label}</span>
            </span>
            {/* the sun above the threshold */}
            <span
              className="absolute bottom-1.5 rounded-full transition-all duration-700"
              style={{
                width: active ? 5 : 0,
                height: active ? 5 : 0,
                background: '#F4DFA4',
                boxShadow: active ? '0 0 10px 2px rgba(244,223,164,0.8)' : 'none',
              }}
            />
          </button>
        );
      })}
    </nav>

    {/* ── Search & Thoth ─────────────────────────────────────────── */}
    <div className="flex items-center gap-3">
      <button
        onClick={onOpenCommand}
        className="group hidden md:flex items-center gap-2.5 h-9 px-1 min-w-[200px] flex-shrink-0 border-b border-temple-lineStrong hover:border-gold-divine transition-colors duration-500 text-ink-faint hover:text-ink"
        title="Consult the archive (Ctrl+K)"
      >
        <Search className="w-3.5 h-3.5 text-gold-ancient" strokeWidth={1.6} />
        <span className="editorial italic text-[14px] flex-1 text-left whitespace-nowrap">Consult the archive…</span>
        <kbd className="telemetry text-[10px] text-ink-faint border border-temple-line rounded-full px-1.5 whitespace-nowrap">Ctrl K</kbd>
      </button>
      <button onClick={onOpenCommand} className="btn-seal md:hidden" aria-label="Search the archive">
        <Search className="w-4 h-4" />
      </button>

      <button
        onClick={onOpenAgent}
        title="Thoth investigates a question: searches, traces lineage, proposes links for your review and writes a note"
        className="group flex items-center gap-2.5 h-10 pl-1 pr-4 rounded-full border flex-shrink-0 whitespace-nowrap transition-all duration-500 hover:shadow-[0_0_24px_rgba(152,116,209,0.25)]"
        style={{ borderColor: 'rgba(185,154,232,0.38)', background: 'rgba(19,11,32,0.7)' }}
      >
        <ThothSeal size={32} working={thothWorking} />
        <span className="flex flex-col items-start leading-none">
          <span className="text-[12px] tracking-[0.12em] uppercase text-knowledge-lavender group-hover:text-[#E6D9FA] transition-colors" style={{ fontFamily: "'Cinzel', serif", fontWeight: 600 }}>
            Ask Thoth
          </span>
          <span className="hidden 2xl:block text-[9px] tracking-[0.18em] uppercase text-ink-faint mt-1 whitespace-nowrap">
            {thothWorking ? 'investigating…' : 'research intelligence'}
          </span>
        </span>
      </button>
    </div>
  </header>
);
