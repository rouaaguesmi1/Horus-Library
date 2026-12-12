import React from 'react';
import { EyeOfHorus } from './EyeOfHorus';
import { EpistemicStatus } from '../../lib/types';

/* ─── Epistemic language ───────────────────────────────────────────────── */

export const EPISTEMIC_COLOR: Record<string, string> = {
  VERIFIED: '#E6C979',
  INFERRED: '#9874D1',
  HYPOTHESIS: '#D89A42',
  SPECULATION: '#D66C70',
  USER_DEFINED: '#75CBA4',
};

const BADGE_CLASS: Record<string, string> = {
  VERIFIED: 'badge-verified',
  INFERRED: 'badge-inferred',
  HYPOTHESIS: 'badge-hypothesis',
  SPECULATION: 'badge-speculation',
  USER_DEFINED: 'badge-user',
};

export const epistemicClass = (status?: string) => BADGE_CLASS[status || ''] || 'badge-inferred';

const PLAIN_LABEL: Record<string, string> = {
  VERIFIED: 'Verified',
  INFERRED: 'Inferred',
  HYPOTHESIS: 'Hypothesis',
  SPECULATION: 'Speculation',
  USER_DEFINED: 'Researcher-defined',
};

export const EpistemicBadge: React.FC<{ status?: EpistemicStatus | string; confidence?: number; className?: string }> = ({ status, confidence, className = '' }) => (
  <span
    className={`inline-flex items-center gap-1 px-2 py-[1px] text-[10px] whitespace-nowrap ${epistemicClass(status)} ${className}`}
    title={status === 'HYPOTHESIS' || status === 'SPECULATION' ? 'Not established: awaiting evidence or review' : undefined}
  >
    {PLAIN_LABEL[status || ''] || status}
    {confidence != null && <span className="opacity-70">· {Math.round(confidence * 100)}%</span>}
  </span>
);

/* ─── Chamber structure ────────────────────────────────────────────────── */

export const ChamberHeader: React.FC<{ numeral: string; name: string; title: string; children?: React.ReactNode; right?: React.ReactNode }> = ({ numeral, name, title, children, right }) => (
  <header className="px-6 pt-5 pb-4 surface-deep border-b border-temple-line">
    <div className="flex items-end justify-between gap-6 flex-wrap">
      <div>
        <div className="chamber-eyebrow">Chamber {numeral} · {name}</div>
        <h2 className="chamber-title mt-1">{title}</h2>
      </div>
      {right}
    </div>
    {children && <div className="mt-4">{children}</div>}
  </header>
);

export const GoldDivider: React.FC<{ glyph?: string; className?: string }> = ({ glyph = '◆', className = '' }) => (
  <div className={`gold-divider text-[8px] ${className}`} aria-hidden="true">{glyph}</div>
);

/** A chamber fades in out of the light when it is entered. */
export const ChamberTransition: React.FC<{ chamberKey: string; children: React.ReactNode }> = ({ chamberKey, children }) => (
  <div key={chamberKey} className="chamber-enter flex w-full h-full min-h-0">{children}</div>
);

/* ─── Loading and empty states ─────────────────────────────────────────── */

export const EyeLoader: React.FC<{ label: string; size?: number }> = ({ label, size = 64 }) => (
  <div className="w-full h-full min-h-[200px] flex flex-col items-center justify-center gap-4" role="status">
    <EyeOfHorus size={size} illuminate="working" />
    <span className="chamber-eyebrow">{label}</span>
  </div>
);

export const TempleEmpty: React.FC<{ glyph?: string; title: string; children?: React.ReactNode }> = ({ glyph = '𓂀', title, children }) => (
  <div className="max-w-md mx-auto mt-14 text-center space-y-3 animate-rise">
    <div className="font-glyph text-4xl text-gold-ancient/50" aria-hidden="true">{glyph}</div>
    <h3 className="editorial text-xl text-ink">{title}</h3>
    {children && <div className="text-sm text-ink-soft leading-relaxed">{children}</div>}
  </div>
);

/* ─── Thoth ────────────────────────────────────────────────────────────── */

/** Thoth's seal: the Eye inside a slowly turning ring of light. Brighter and faster while he works. */
export const ThothSeal: React.FC<{ size?: number; working?: boolean }> = ({ size = 34, working = false }) => (
  <span className="relative inline-flex items-center justify-center rounded-full flex-shrink-0" style={{ width: size, height: size, background: 'radial-gradient(circle, rgba(152,116,209,0.25), rgba(12,8,18,0.9) 70%)' }}>
    <span className="seal-ring" style={working ? { animationDuration: '1.6s' } : undefined} />
    <EyeOfHorus size={size * 0.72} illuminate={working ? 'working' : true} glow={false} title="Thoth" />
  </span>
);

/** The stages Thoth's agent reports, in order. Only stages actually received are lit. */
export const THOTH_STAGES: Array<{ key: string; label: string }> = [
  { key: 'PLAN', label: 'Plan' },
  { key: 'SEARCH', label: 'Search' },
  { key: 'RETRIEVE', label: 'Retrieve' },
  { key: 'ANALYZE', label: 'Analyze' },
  { key: 'GRAPH_QUERY', label: 'Graph' },
  { key: 'CROSS_DOMAIN_SEARCH', label: 'Cross-domain' },
  { key: 'GENERATE_CANDIDATE_CONNECTIONS', label: 'Candidates' },
  { key: 'VERIFY', label: 'Verify' },
  { key: 'SCORE_CONFIDENCE', label: 'Score' },
  { key: 'STORE', label: 'Store' },
  { key: 'EXPLAIN', label: 'Explain' },
];

export const ResearchActivity: React.FC<{ reached: Set<string>; current?: string; failed?: boolean }> = ({ reached, current, failed }) => (
  <ol className="flex items-center w-full" aria-label="Investigation stages">
    {THOTH_STAGES.map((stage, i) => {
      const done = reached.has(stage.key);
      const active = current === stage.key;
      return (
        <li key={stage.key} className="flex items-center flex-1 last:flex-none min-w-0">
          <div className="flex flex-col items-center gap-1 min-w-0" title={stage.label}>
            <span
              className="block rounded-full transition-all duration-700"
              style={{
                width: active ? 10 : 7,
                height: active ? 10 : 7,
                background: failed && active ? '#D66C70' : done ? '#E6C979' : 'transparent',
                border: `1px solid ${done ? '#E6C979' : 'rgba(230,201,121,0.3)'}`,
                boxShadow: active ? '0 0 12px rgba(244,223,164,0.9)' : done ? '0 0 6px rgba(230,201,121,0.4)' : 'none',
              }}
            />
            <span className={`text-[9px] tracking-wider uppercase truncate hidden md:block ${done ? 'text-ink-soft' : 'text-ink-faint/60'}`}>{stage.label}</span>
          </div>
          {i < THOTH_STAGES.length - 1 && (
            <span className="flex-1 h-px mx-1 mb-3 md:mb-4 transition-all duration-700" style={{ background: done && reached.has(THOTH_STAGES[i + 1].key) ? 'rgba(230,201,121,0.6)' : 'rgba(230,201,121,0.12)' }} />
          )}
        </li>
      );
    })}
  </ol>
);
