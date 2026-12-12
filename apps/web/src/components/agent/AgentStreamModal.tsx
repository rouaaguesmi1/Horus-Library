import React, { useState, useEffect, useRef, useMemo } from 'react';
import { X, Feather, Orbit, ChevronDown } from 'lucide-react';
import { AgentEvent, GraphNode } from '../../lib/types';
import { api } from '../../lib/api';
import { ManuscriptText } from '../brand/ManuscriptText';
import { ThothSeal, ResearchActivity, EpistemicBadge, GoldDivider, EPISTEMIC_COLOR } from '../brand/primitives';

interface AgentStreamModalProps {
  isOpen: boolean;
  initialQuery?: string;
  onClose: () => void;
  onSelectNode: (node: GraphNode) => void;
  onRefreshGraph: () => void;
  onOpenNotes?: () => void;
  onRunningChange?: (running: boolean) => void;
}

const SUGGESTIONS = [
  'How did cybernetics lead to reinforcement learning?',
  'What are the mathematical roots of the transformer?',
  'How did backpropagation overcome the perceptron critique?',
  'Where does predictive coding meet deep learning?',
];

const pretty = (s: string) => s.replace(/_/g, ' ').toLowerCase();

/** Thoth's answer as a manuscript; [[links]] to known entities open them in the cosmos. */
const Manuscript: React.FC<{ text: string; linkTargets: Map<string, GraphNode>; onOpen: (n: GraphNode) => void }> = ({ text, linkTargets, onOpen }) => (
  <ManuscriptText
    text={text}
    renderLink={(target, label, key) => {
      const node = linkTargets.get(target.toLowerCase());
      return node ? (
        <button key={key} onClick={() => onOpen(node)} className="text-gold-divine underline decoration-gold-bronze underline-offset-4 hover:text-gold-light">{label}</button>
      ) : (
        <span key={key} className="text-gold-divine">{label}</span>
      );
    }}
  />
);

export const AgentStreamModal: React.FC<AgentStreamModalProps> = ({
  isOpen,
  initialQuery = 'How did cybernetics lead to reinforcement learning?',
  onClose,
  onSelectNode,
  onRefreshGraph,
  onOpenNotes,
  onRunningChange
}) => {
  const [query, setQuery] = useState<string>(initialQuery);
  const [events, setEvents] = useState<AgentEvent[]>([]);
  const [running, setRunning] = useState<boolean>(false);
  const [streamError, setStreamError] = useState<string | null>(null);
  const [blessing, setBlessing] = useState<number>(0);
  const [logOpen, setLogOpen] = useState<boolean>(true);
  const logRef = useRef<HTMLDivElement>(null);
  const closeStreamRef = useRef<(() => void) | null>(null);

  useEffect(() => setQuery(initialQuery), [initialQuery]);
  useEffect(() => onRunningChange?.(running), [running, onRunningChange]);
  useEffect(() => { if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight; }, [events]);
  useEffect(() => () => closeStreamRef.current?.(), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    if (isOpen) window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const reached = useMemo(() => new Set(events.map(e => e.stage)), [events]);
  const current = events[events.length - 1]?.stage;
  const finale = events.find(e => e.stage === 'EXPLAIN');
  const failure = events.find(e => e.stage === 'ERROR');
  const fp = finale?.payload || {};
  const primary: GraphNode | undefined = fp.primary_node;
  const proposals: any[] = fp.established_connections || [];
  const documented: any[] = fp.documented_relations || [];
  const lineage: any = fp.lineage;

  const linkTargets = useMemo(() => {
    const map = new Map<string, GraphNode>();
    if (primary) map.set(primary.name.toLowerCase(), primary);
    proposals.forEach(c => c.target_node && map.set(c.target_node.name.toLowerCase(), c.target_node));
    (lineage?.steps || []).forEach((st: any) => {
      map.set(st.from.name.toLowerCase(), st.from);
      map.set(st.to.name.toLowerCase(), st.to);
    });
    return map;
  }, [primary, proposals, lineage]);

  const start = (q?: string) => {
    const text = (q ?? query).trim();
    if (!text || running) return;
    if (q) setQuery(q);
    closeStreamRef.current?.();
    setEvents([]);
    setStreamError(null);
    setLogOpen(true);
    setRunning(true);

    closeStreamRef.current = api.streamAgentInvestigation(
      text,
      undefined,
      (evt) => {
        setEvents(prev => [...prev, evt]);
        if (evt.stage === 'EXPLAIN' || evt.stage === 'ERROR') {
          if (evt.stage === 'EXPLAIN') { setBlessing(Date.now()); setLogOpen(false); }
          setRunning(false);
          closeStreamRef.current = null;
          onRefreshGraph();
        }
        if (evt.stage === 'SEARCH' && evt.payload?.acquired?.length) onRefreshGraph();
      },
      (err) => {
        setStreamError(err);
        setRunning(false);
        closeStreamRef.current = null;
      }
    );
  };

  const stop = () => {
    closeStreamRef.current?.();
    closeStreamRef.current = null;
    setRunning(false);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-fade-in" style={{ background: 'radial-gradient(ellipse at 50% 30%, rgba(19,11,32,0.75), rgba(4,3,8,0.92))' }} role="dialog" aria-modal="true" aria-label="Ask Thoth">
      <div className="relative w-full max-w-4xl h-[min(760px,92vh)] flex flex-col overflow-hidden rounded-[28px] surface shadow-chamber">
        {blessing > 0 && <div key={blessing} className="ra-blessing-burst" />}

        {/* ── Thoth ─────────────────────────────────────────────── */}
        <div className="px-8 pt-7 pb-5 flex items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            <ThothSeal size={56} working={running} />
            <div>
              <div className="chamber-eyebrow">Research intelligence</div>
              <h2 className="gold-shimmer" style={{ fontFamily: "'Cinzel', serif", fontSize: 26, fontWeight: 600, letterSpacing: '0.14em' }}>THOTH</h2>
              <p className="editorial italic text-ink-soft text-[15px] -mt-0.5">Scribe of the library. He investigates, connects and questions; he never certifies.</p>
            </div>
          </div>
          <button onClick={onClose} className="btn-seal" aria-label="Close (Esc)" title="Close (Esc). A running investigation continues on the server.">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-8">
          <div className="flex items-end gap-4">
            <label className="flex-1">
              <span className="field-label">Your question</span>
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') start(); }}
                placeholder="What would you have Thoth investigate?"
                className="field-rite editorial !text-[20px] italic"
                autoFocus
              />
            </label>
            {running ? (
              <button onClick={stop} className="btn-rite btn-rite--danger" title="Stop following this investigation">Stop</button>
            ) : (
              <button onClick={() => start()} disabled={!query.trim()} className="btn-rite btn-rite--violet">Ask Thoth</button>
            )}
          </div>
          {(running || events.length > 0) && (
            <div className="mt-5"><ResearchActivity reached={reached} current={running ? current : undefined} failed={!!failure} /></div>
          )}
        </div>

        {/* ── Body ──────────────────────────────────────────────── */}
        <div className="flex-1 min-h-0 overflow-y-auto px-8 py-5 space-y-6">
          {events.length === 0 && !running && !streamError && (
            <div className="pt-6 space-y-4">
              <GoldDivider glyph="𓅝" className="font-glyph text-base" />
              <p className="text-center text-sm text-ink-soft max-w-xl mx-auto leading-relaxed">
                Thoth searches the graph (and OpenAlex when the library knows little), traces documented lineage, proposes new connections as
                <span className="text-epistemic-hypothesis"> hypotheses for your review</span>, and writes his findings to a note.
              </p>
              <div className="flex flex-wrap justify-center gap-2 pt-2">
                {SUGGESTIONS.map(s => (
                  <button key={s} onClick={() => start(s)} className="btn-rite btn-rite--quiet editorial italic !text-[14px]">{s}</button>
                ))}
              </div>
            </div>
          )}

          {/* Scribe's log: the actual events, nothing more */}
          {events.length > 0 && (
            <section>
              <button onClick={() => setLogOpen(o => !o)} className="flex items-center gap-2 chamber-eyebrow hover:text-gold-divine">
                <ChevronDown className={`w-3 h-3 transition-transform ${logOpen ? '' : '-rotate-90'}`} />
                The scribe's log · {events.length} entries
              </button>
              {logOpen && (
                <div ref={logRef} className="mt-3 max-h-60 overflow-y-auto space-y-1.5 pr-2">
                  {events.filter(e => e.stage !== 'EXPLAIN').map((evt, i) => (
                    <div key={i} className="grid grid-cols-[92px_1fr] gap-3 telemetry animate-fade-in">
                      <span className={evt.stage === 'ERROR' ? 'text-epistemic-speculation' : 'text-gold-ancient'}>{pretty(evt.stage)}</span>
                      <span className="text-ink-soft font-sans text-[12px] leading-relaxed">
                        {evt.message}
                        {evt.payload?.relation && (
                          <span className={`ml-2 ${evt.payload.accepted ? 'text-epistemic-hypothesis' : 'text-ink-faint'}`}>
                            {evt.payload.accepted ? 'kept as a candidate' : 'set aside'} ({Math.round(evt.payload.confidence * 100)}%)
                          </span>
                        )}
                      </span>
                    </div>
                  ))}
                  {running && <div className="telemetry text-ink-faint animate-pulse pl-[104px]">…</div>}
                </div>
              )}
            </section>
          )}

          {(streamError || failure) && (
            <div role="alert" className="inscription text-sm" style={{ color: '#F2B4B6' }}>
              {streamError || failure?.message}
            </div>
          )}

          {/* Findings */}
          {finale && (
            <section className="space-y-6 animate-rise">
              <GoldDivider glyph="𓂀" className="font-glyph text-base" />

              <div>
                <div className="flex items-baseline justify-between gap-4 mb-3">
                  <h3 className="chamber-eyebrow">Thoth's synthesis</h3>
                  <span className="telemetry text-ink-faint">
                    {fp.synthesis_source && fp.synthesis_source !== 'deterministic' ? `written with ${fp.synthesis_source}` : 'composed directly from the graph'}
                  </span>
                </div>
                <Manuscript text={finale.message} linkTargets={linkTargets} onOpen={onSelectNode} />
              </div>

              {lineage && (
                <div>
                  <div className="flex items-baseline justify-between gap-4 mb-3">
                    <h3 className="chamber-eyebrow">The route Thoth traced</h3>
                    <span className="telemetry text-ink-faint">{lineage.total_hops} hops · combined confidence {Math.round(lineage.path_confidence * 100)}%</span>
                  </div>
                  <ol className="relative pl-6">
                    {[lineage.steps[0].from, ...lineage.steps.map((st: any) => st.to)].map((node: GraphNode, i: number) => {
                      const step = i > 0 ? lineage.steps[i - 1] : null;
                      return (
                        <li key={`${node.id}-${i}`} className="relative pb-3 last:pb-0">
                          {i < lineage.steps.length && (
                            <span className="absolute -left-[18px] top-3 bottom-0 w-px" style={{ background: EPISTEMIC_COLOR[lineage.steps[i].status] || '#9874D1', opacity: 0.7, borderLeft: lineage.steps[i].status === 'HYPOTHESIS' ? '1px dashed' : undefined }} />
                          )}
                          <span className="absolute -left-[22px] top-1.5 w-[9px] h-[9px] rounded-full" style={{ background: i === 0 || i === lineage.steps.length ? '#F4DFA4' : '#0C0812', border: '1px solid #E6C979', boxShadow: '0 0 8px rgba(244,223,164,0.5)' }} />
                          {step && (
                            <div className="flex items-center gap-2 mb-0.5">
                              <span className="telemetry text-knowledge-lavender">{pretty(step.relation || 'related')}</span>
                              <EpistemicBadge status={step.status} confidence={step.confidence} />
                            </div>
                          )}
                          <button onClick={() => onSelectNode(node)} className="editorial text-[17px] text-ink hover:text-gold-light text-left">
                            {node.name}{node.temporal_anchor ? <span className="telemetry text-gold-ancient ml-2">{node.temporal_anchor}</span> : null}
                          </button>
                        </li>
                      );
                    })}
                  </ol>
                  {lineage.contains_unverified_links && (
                    <p className="text-[12px] text-epistemic-hypothesis mt-2">This route passes through at least one unverified link.</p>
                  )}
                </div>
              )}

              {documented.length > 0 && (
                <div>
                  <h3 className="chamber-eyebrow mb-3">Documented evidence</h3>
                  <ul className="space-y-2">
                    {documented.map((r, i) => (
                      <li key={i} className="inscription text-[13px] text-ink-soft leading-relaxed">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-ink">{r.direction === 'incoming' ? `${r.other} → ${pretty(r.relation)} → ${primary?.name ?? 'anchor'}` : `${primary?.name ?? 'anchor'} → ${pretty(r.relation)} → ${r.other}`}</span>
                          <EpistemicBadge status={r.status} confidence={r.confidence} />
                        </div>
                        {r.reasoning && <div className="mt-0.5 text-[12px]">{r.reasoning}</div>}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div>
                <h3 className="chamber-eyebrow mb-1">New hypotheses</h3>
                <p className="text-[12px] text-ink-faint mb-3">Unverified. Stored with provenance and shown dashed in the graph until you accept or reject them.</p>
                {proposals.length === 0 ? (
                  <p className="text-[13px] text-ink-soft">None cleared the confidence threshold this time.</p>
                ) : (
                  <ul className="space-y-2.5">
                    {proposals.map((c, i) => (
                      <li key={i} className="inscription">
                        <div className="flex items-center gap-2 flex-wrap">
                          <button onClick={() => onSelectNode(c.target_node)} className="editorial text-[17px] text-ink hover:text-gold-light">{c.target_node.name}</button>
                          <span className="telemetry text-knowledge-lavender">{pretty(c.relation_type)}</span>
                          <EpistemicBadge status={c.epistemic_status} confidence={c.confidence} />
                        </div>
                        <div className="text-[12px] text-ink-soft mt-0.5">{c.evidence}</div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="flex flex-wrap gap-2.5 pb-2">
                {primary && (
                  <button onClick={() => onSelectNode(primary)} className="btn-rite btn-rite--gold"><Orbit className="w-3.5 h-3.5" /> Show {primary.name} in the cosmos</button>
                )}
                {fp.note_id && onOpenNotes && (
                  <button onClick={onOpenNotes} className="btn-rite btn-rite--violet"><Feather className="w-3.5 h-3.5" /> Open the note Thoth wrote</button>
                )}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
