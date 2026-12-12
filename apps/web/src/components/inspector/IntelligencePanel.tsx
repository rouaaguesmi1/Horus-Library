import React, { useState, useEffect, useMemo } from 'react';
import { X, ExternalLink, Feather, ArrowRight, Check, ThumbsDown, Link2 } from 'lucide-react';
import { GraphNode, GraphEdge, CandidateConnection, ContradictionReport, DialecticItem, EpistemicStatus } from '../../lib/types';
import { api, errorMessage } from '../../lib/api';
import { EyeOfHorus } from '../brand/EyeOfHorus';
import { EpistemicBadge, GoldDivider, ThothSeal, epistemicClass, EPISTEMIC_COLOR } from '../brand/primitives';

interface IntelligencePanelProps {
  node: GraphNode | null;
  selectedEdge: GraphEdge | null;
  graphNodes?: GraphNode[];
  onClose: () => void;
  onNavigateToNode: (nodeId: string) => void;
  onCreateNoteForNode: (node: GraphNode) => void;
  onInvestigate?: (query: string) => void;
  onGraphChanged?: () => void;
}

/** Kept for existing callers: the badge class for an epistemic status. */
export const statusBadgeClass = (status?: EpistemicStatus | string) => epistemicClass(status);

const pretty = (relation: string) => relation.replace(/_/g, ' ').toLowerCase();

// react-force-graph replaces link endpoints with node objects; normalise back to IDs
const endpointId = (end: any): string => (typeof end === 'object' && end !== null ? end.id : end);

const PANEL = 'w-[22rem] lg:w-96 max-w-[92vw] h-full surface-deep border-l border-temple-line flex flex-col z-20 select-text shadow-chamber animate-fade-in';

const SectionTitle: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <h3 className="chamber-eyebrow mb-2">{children}</h3>
);

const EmptyNote: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <p className="editorial italic text-[15px] text-ink-faint">{children}</p>
);

const CloseSeal: React.FC<{ onClose: () => void }> = ({ onClose }) => (
  <button onClick={onClose} title="Close (Esc)" aria-label="Close inspector" className="btn-seal btn-seal--sm flex-shrink-0">
    <X className="w-3.5 h-3.5" />
  </button>
);

export const IntelligencePanel: React.FC<IntelligencePanelProps> = ({
  node,
  selectedEdge,
  graphNodes = [],
  onClose,
  onNavigateToNode,
  onCreateNoteForNode,
  onInvestigate,
  onGraphChanged
}) => {
  const [activeTab, setActiveTab] = useState<'overview' | 'contradictions' | 'discoveries'>('overview');
  const [dialectics, setDialectics] = useState<ContradictionReport | null>(null);
  const [relations, setRelations] = useState<{ nodes: GraphNode[]; edges: GraphEdge[] } | null>(null);
  const [candidates, setCandidates] = useState<CandidateConnection[]>([]);
  const [loadingDiscoveries, setLoadingDiscoveries] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{ text: string; error?: boolean } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const nodeNames = useMemo(() => {
    const map = new Map<string, string>();
    graphNodes.forEach(n => map.set(n.id, n.name));
    relations?.nodes.forEach(n => map.set(n.id, n.name));
    return map;
  }, [graphNodes, relations]);

  useEffect(() => {
    setFeedback(null);
  }, [node?.id, selectedEdge?.id]);

  useEffect(() => {
    if (!node) return;
    let cancelled = false;
    setDialectics(null);
    setRelations(null);
    setCandidates([]);
    setLoadingDiscoveries(true);

    api.getContradictions(node.id).then(d => !cancelled && setDialectics(d)).catch(console.error);
    api.getNeighborhood(node.id, 1).then(d => !cancelled && setRelations(d)).catch(console.error);
    api.discoverConnections(node.id, undefined, 0.5)
      .then(res => !cancelled && setCandidates(res.candidates || []))
      .catch(console.error)
      .finally(() => !cancelled && setLoadingDiscoveries(false));

    return () => { cancelled = true; };
  }, [node?.id]);

  const runAction = async (key: string, fn: () => Promise<unknown>, success: string) => {
    setBusy(key);
    setFeedback(null);
    try {
      await fn();
      setFeedback({ text: success });
      onGraphChanged?.();
    } catch (e) {
      setFeedback({ text: errorMessage(e), error: true });
    } finally {
      setBusy(null);
    }
  };

  const acceptCandidate = (cand: CandidateConnection) =>
    runAction(`cand-${cand.target_node.id}`, async () => {
      await api.createConnection({
        source_id: cand.source_node.id,
        target_id: cand.target_node.id,
        relation: cand.relation_type,
        reasoning: cand.reasoning,
        confidence: cand.confidence,
        epistemic_status: cand.epistemic_status,
        from_candidate: true,
        evidence: cand.evidence
      });
      setCandidates(prev => prev.filter(c => c.target_node.id !== cand.target_node.id));
    }, `Added "${pretty(cand.relation_type)}" link to ${cand.target_node.name} as ${cand.epistemic_status}.`);

  const feedbackBanner = feedback && (
    <p className={`text-sm editorial mt-2 animate-fade-in ${feedback.error ? 'text-epistemic-speculation' : 'text-gold-divine'}`} role="status">
      {feedback.text}
    </p>
  );

  if (!node && !selectedEdge) {
    return (
      <aside className={`${PANEL} items-center justify-center text-center p-8`}>
        <EyeOfHorus size={56} illuminate />
        <h3 className="chamber-title !text-base mt-4">The Inspector</h3>
        <p className="editorial text-[15px] mt-2 text-ink-soft max-w-xs leading-relaxed">
          Select an entity or a relationship in the cosmos to read its provenance, documented lineage, debates and candidate connections.
        </p>
      </aside>
    );
  }

  // ─── Edge inspection ───────────────────────────────────────────────────────
  if (selectedEdge) {
    const sourceId = endpointId(selectedEdge.source);
    const targetId = endpointId(selectedEdge.target);
    const evidence = (selectedEdge as any).evidence;
    const rejected = selectedEdge.metadata?.rejected;
    const color = EPISTEMIC_COLOR[selectedEdge.epistemic_status] || EPISTEMIC_COLOR.INFERRED;
    const dashed = ['HYPOTHESIS', 'SPECULATION', 'USER_DEFINED'].includes(selectedEdge.epistemic_status);

    return (
      <aside className={PANEL} aria-label="Relationship inspector">
        <header className="px-5 pt-5 pb-3 flex items-start justify-between gap-3 border-b border-temple-line">
          <div className="chamber-eyebrow pt-2">A relationship</div>
          <CloseSeal onClose={onClose} />
        </header>

        <div className="px-5 py-5 flex-1 overflow-y-auto space-y-6">
          {/* the two ends, joined by the link drawn in its epistemic style */}
          <div className="flex gap-4">
            <div className="flex flex-col items-center pt-2 pb-2 w-3 flex-shrink-0" aria-hidden="true">
              <span className="w-2.5 h-2.5 rounded-full bg-gold-divine shadow-[0_0_8px_rgba(230,201,121,0.6)]" />
              <span className="flex-1 my-1" style={{ borderLeft: `2px ${dashed ? 'dashed' : 'solid'} ${color}`, opacity: rejected ? 0.35 : 1 }} />
              <span className="w-2.5 h-2.5 rounded-full bg-gold-divine shadow-[0_0_8px_rgba(230,201,121,0.6)]" />
            </div>
            <div className="space-y-3 min-w-0">
              <button onClick={() => onNavigateToNode(sourceId)} className="block text-left editorial text-xl leading-tight text-ink hover:text-gold-divine">
                {nodeNames.get(sourceId) || sourceId}
              </button>
              <div className="telemetry uppercase tracking-[0.14em]" style={{ color }}>{pretty(selectedEdge.relation)}</div>
              <button onClick={() => onNavigateToNode(targetId)} className="block text-left editorial text-xl leading-tight text-ink hover:text-gold-divine">
                {nodeNames.get(targetId) || targetId}
              </button>
            </div>
          </div>

          <dl className="grid grid-cols-[1fr_auto] gap-y-2 text-sm">
            <dt className="text-ink-faint">Epistemic status</dt>
            <dd><EpistemicBadge status={selectedEdge.epistemic_status} /></dd>
            <dt className="text-ink-faint">Confidence</dt>
            <dd className="telemetry text-gold-divine text-right">{Math.round(selectedEdge.confidence * 100)}%</dd>
            {selectedEdge.temporal_validity && (<>
              <dt className="text-ink-faint">Established</dt>
              <dd className="telemetry text-ink text-right">{selectedEdge.temporal_validity}</dd>
            </>)}
            <dt className="text-ink-faint">Reviewed by you</dt>
            <dd className={`telemetry text-right ${rejected ? 'text-epistemic-speculation' : selectedEdge.human_verified ? 'text-epistemic-user' : 'text-ink-soft'}`}>
              {rejected ? 'rejected' : selectedEdge.human_verified ? 'yes' : 'not yet'}
            </dd>
          </dl>

          <section>
            <SectionTitle>Rationale</SectionTitle>
            <p className="editorial text-[16px] leading-relaxed text-ink/90">
              {selectedEdge.reasoning || 'No written rationale was recorded for this relationship.'}
            </p>
          </section>

          {evidence && (
            <section className="inscription space-y-1">
              <SectionTitle>Provenance</SectionTitle>
              {evidence.excerpt_or_proof && <p className="editorial italic text-[15px] text-ink-soft">{evidence.excerpt_or_proof}</p>}
              {evidence.discovered_by && <p className="telemetry text-ink-faint">proposed by {evidence.discovered_by}</p>}
            </section>
          )}

          <section className="pt-4 border-t border-temple-line">
            <SectionTitle>Your judgement</SectionTitle>
            <div className="flex flex-wrap gap-2">
              <button
                disabled={busy !== null}
                onClick={() => runAction('accept', () => api.submitFeedback(selectedEdge.id, 'ACCEPT'), 'Accepted: now VERIFIED.')}
                className="btn-rite btn-rite--gold btn-rite--sm"
              >
                <Check className="w-3 h-3" /> Accept
              </button>
              <button
                disabled={busy !== null}
                onClick={() => runAction('reject', () => api.submitFeedback(selectedEdge.id, 'REJECT'), 'Rejected: kept as SPECULATION and excluded from lineage paths.')}
                className="btn-rite btn-rite--danger btn-rite--sm"
              >
                <ThumbsDown className="w-3 h-3" /> Reject
              </button>
            </div>
            {feedbackBanner}
          </section>
        </div>
      </aside>
    );
  }

  if (!node) return null;

  const meta = node.metadata || {};
  const link: string | null = meta.url || (meta.doi ? (String(meta.doi).startsWith('http') ? meta.doi : `https://doi.org/${meta.doi}`) : null)
    || (meta.arxiv_id ? `https://arxiv.org/abs/${meta.arxiv_id}` : null);

  const directRelations = (relations?.edges || [])
    .filter(e => e.source === node.id || e.target === node.id)
    .sort((a, b) => b.confidence - a.confidence);

  const dialecticGroups: Array<[string, DialecticItem[], string]> = dialectics ? [
    ['Contradictions', dialectics.contradictions, EPISTEMIC_COLOR.SPECULATION],
    ['Critiques', dialectics.critiques, EPISTEMIC_COLOR.HYPOTHESIS],
    ['Supporting evidence', dialectics.supporting_evidence, EPISTEMIC_COLOR.USER_DEFINED]
  ] : [];

  const tabs: Array<[typeof activeTab, string]> = [
    ['overview', 'Chronicle'],
    ['contradictions', 'Dialectics'],
    ['discoveries', `Candidates${candidates.length ? ` · ${candidates.length}` : ''}`],
  ];

  return (
    <aside className={PANEL} aria-label={`Inspector: ${node.name}`}>
      {/* Header */}
      <header className="px-5 pt-5 pb-4 border-b border-temple-line">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap pt-1">
            <span className="telemetry uppercase tracking-[0.16em] text-gold-ancient">{node.type}</span>
            <EpistemicBadge status={node.epistemic_status} />
          </div>
          <CloseSeal onClose={onClose} />
        </div>
        <h2 className="editorial text-[1.7rem] leading-[1.15] text-gold-light mt-2 break-words">{node.name}</h2>
        <div className="flex items-center flex-wrap gap-x-3 gap-y-1 mt-2 telemetry text-ink-faint">
          {node.temporal_anchor != null && <span className="text-gold-divine">{node.temporal_anchor}</span>}
          <span className="text-knowledge-lavender">{node.domain}</span>
          {link && (
            <a href={link} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:text-gold-divine">
              <ExternalLink className="w-3 h-3" /> source
            </a>
          )}
        </div>
      </header>

      <nav className="flex px-3 border-b border-temple-line" role="tablist" aria-label="Inspector sections">
        {tabs.map(([key, label]) => (
          <button
            key={key}
            role="tab"
            aria-selected={activeTab === key}
            onClick={() => setActiveTab(key)}
            className={`relative flex-1 py-3 text-[11px] uppercase tracking-[0.16em] transition-colors ${activeTab === key ? 'text-gold-divine' : 'text-ink-faint hover:text-ink-soft'}`}
          >
            {label}
            {activeTab === key && <span className="absolute left-1/4 right-1/4 -bottom-px h-px bg-gradient-to-r from-transparent via-gold-divine to-transparent" aria-hidden="true" />}
          </button>
        ))}
      </nav>

      <div className="flex-1 overflow-y-auto px-5 py-5 space-y-6">
        {activeTab === 'overview' && (
          <>
            <p className="editorial text-[16.5px] leading-relaxed text-ink/90">{node.description}</p>

            {node.subfields && node.subfields.length > 0 && (
              <p className="text-sm text-ink-soft">
                {node.subfields.map((sf, i) => <span key={sf}>{i > 0 && <span className="mx-1.5 text-gold-bronze">·</span>}{sf}</span>)}
              </p>
            )}

            {(meta.authors || meta.venue || meta.doi || meta.arxiv_id || meta.citation_count) && (
              <section>
                <SectionTitle>Bibliographic record</SectionTitle>
                <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
                  {meta.authors && (Array.isArray(meta.authors) ? meta.authors.length > 0 : true) && (<>
                    <dt className="text-ink-faint">Authors</dt>
                    <dd className="text-ink">{Array.isArray(meta.authors) ? meta.authors.join(', ') : meta.authors}</dd>
                  </>)}
                  {meta.venue && (<><dt className="text-ink-faint">Venue</dt><dd className="text-ink italic editorial">{meta.venue}</dd></>)}
                  {meta.doi && (<><dt className="text-ink-faint">DOI</dt><dd className="telemetry text-gold-divine truncate">{meta.doi}</dd></>)}
                  {meta.arxiv_id && (<><dt className="text-ink-faint">arXiv</dt><dd className="telemetry text-gold-divine">{meta.arxiv_id}</dd></>)}
                  {meta.citation_count ? (<><dt className="text-ink-faint">Cited by</dt><dd className="telemetry text-ink">{meta.citation_count}</dd></>) : null}
                </dl>
              </section>
            )}

            <section>
              <SectionTitle>Documented relationships {relations ? `· ${directRelations.length}` : ''}</SectionTitle>
              {!relations ? (
                <p className="telemetry text-ink-faint">Reading the record…</p>
              ) : directRelations.length === 0 ? (
                <EmptyNote>No relationships recorded yet. See the Candidates, or ask Thoth to investigate.</EmptyNote>
              ) : (
                <ul className="space-y-2.5">
                  {directRelations.slice(0, 25).map(e => {
                    const outgoing = e.source === node.id;
                    const otherId = outgoing ? e.target : e.source;
                    return (
                      <li key={e.id} className="inscription">
                        <button onClick={() => onNavigateToNode(otherId)} className="w-full text-left group">
                          <span className="flex items-center justify-between gap-2">
                            <span className="telemetry uppercase tracking-wider" style={{ color: EPISTEMIC_COLOR[e.epistemic_status] || EPISTEMIC_COLOR.INFERRED }}>
                              {outgoing ? `${pretty(e.relation)} →` : `← ${pretty(e.relation)}`}
                            </span>
                            <EpistemicBadge status={e.epistemic_status} />
                          </span>
                          <span className="block editorial text-[16px] leading-snug text-ink-soft group-hover:text-gold-divine mt-0.5 line-clamp-2">{nodeNames.get(otherId) || otherId}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            <div className="flex flex-wrap gap-2 pt-1">
              <button onClick={() => onCreateNoteForNode(node)} className="btn-rite btn-rite--sm">
                <Feather className="w-3 h-3" /> Write a note
              </button>
              {onInvestigate && (
                <button onClick={() => onInvestigate(`Investigate intellectual roots of ${node.name}`)} className="btn-rite btn-rite--violet btn-rite--sm">
                  <ThothSeal size={16} /> Ask Thoth
                </button>
              )}
            </div>
          </>
        )}

        {activeTab === 'contradictions' && (
          <div className="space-y-6">
            {!dialectics ? (
              <p className="telemetry text-ink-faint">Weighing the arguments…</p>
            ) : (
              <>
                {dialecticGroups.every(([, items]) => items.length === 0) && (
                  <EmptyNote>No critiques, contradictions or supporting evidence are recorded for this entity.</EmptyNote>
                )}
                {dialecticGroups.filter(([, items]) => items.length > 0).map(([label, items, color]) => (
                  <section key={label}>
                    <SectionTitle><span style={{ color }}>{label}</span></SectionTitle>
                    <ul className="space-y-3">
                      {items.map(item => (
                        <li key={item.edge_id} className="pl-4 relative">
                          <span className="absolute left-0 top-1 bottom-1 w-px" style={{ background: color, opacity: 0.6 }} aria-hidden="true" />
                          <button onClick={() => onNavigateToNode(item.entity.id)} className="text-left group">
                            <span className="block text-sm text-ink group-hover:text-gold-divine">
                              {item.direction === 'incoming'
                                ? `${item.entity.name} ${pretty(item.relation)} this`
                                : `This ${pretty(item.relation)} ${item.entity.name}`}
                            </span>
                            <span className="block editorial italic text-[15px] text-ink-soft leading-relaxed mt-0.5">{item.reasoning}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </section>
                ))}

                {dialectics.known_limitations.length > 0 && (
                  <section>
                    <SectionTitle>Known limitations</SectionTitle>
                    <ul className="space-y-1.5 editorial text-[15px] text-ink-soft">
                      {dialectics.known_limitations.map((lim, i) => <li key={i} className="flex gap-2"><span className="text-gold-ancient">·</span>{lim}</li>)}
                    </ul>
                  </section>
                )}

                {[...dialectics.open_questions, ...dialectics.suggested_inquiries].length > 0 && (
                  <section>
                    <SectionTitle>{dialectics.open_questions.length ? 'Open questions' : 'Questions to investigate'}</SectionTitle>
                    <ul className="space-y-1">
                      {[...dialectics.open_questions, ...dialectics.suggested_inquiries].map((q, i) => (
                        <li key={i}>
                          <button
                            disabled={!onInvestigate}
                            onClick={() => onInvestigate?.(q)}
                            title={onInvestigate ? 'Ask Thoth' : undefined}
                            className="w-full text-left editorial text-[15px] text-ink-soft hover:text-knowledge-lavender flex items-start justify-between gap-2 py-1"
                          >
                            <span>{q}</span>
                            {onInvestigate && <ArrowRight className="w-3.5 h-3.5 flex-shrink-0 mt-1 opacity-60" />}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
              </>
            )}
          </div>
        )}

        {activeTab === 'discoveries' && (
          <div className="space-y-5">
            <p className="editorial text-[15px] text-ink-soft leading-relaxed">
              Connections the discovery engine proposes but that are <em>not</em> in the graph. They are unverified: weigh the evidence, then admit the ones that hold.
            </p>
            {feedbackBanner}

            {loadingDiscoveries ? (
              <p className="telemetry text-ink-faint">Searching for candidate connections…</p>
            ) : candidates.length > 0 ? (
              candidates.map((cand) => (
                <article key={cand.target_node.id} className="rounded-2xl border border-dashed border-temple-lineStrong p-4 space-y-2 hover:border-epistemic-hypothesis/60 transition-colors">
                  <div className="flex items-start justify-between gap-2">
                    <button onClick={() => onNavigateToNode(cand.target_node.id)} className="editorial text-lg leading-tight text-ink text-left hover:text-gold-divine">
                      {cand.target_node.name}
                    </button>
                    <EpistemicBadge status={cand.epistemic_status} confidence={cand.confidence} className="flex-shrink-0 mt-1" />
                  </div>
                  <div className="telemetry text-knowledge-lavender">{pretty(cand.relation_type)} · {cand.target_node.domain}</div>
                  <p className="editorial italic text-[15px] text-ink-soft leading-relaxed">{cand.evidence}</p>
                  {cand.historical_context && <p className="text-xs text-ink-faint">{cand.historical_context}</p>}
                  <div className="flex items-center justify-end flex-wrap gap-1.5 pt-1">
                    <button onClick={() => setCandidates(prev => prev.filter(c => c.target_node.id !== cand.target_node.id))} className="btn-rite btn-rite--quiet btn-rite--sm">
                      Dismiss
                    </button>
                    <button onClick={() => onNavigateToNode(cand.target_node.id)} className="btn-rite btn-rite--quiet btn-rite--sm">
                      Open <ArrowRight className="w-3 h-3" />
                    </button>
                    <button disabled={busy !== null} onClick={() => acceptCandidate(cand)} className="btn-rite btn-rite--sm">
                      <Link2 className="w-3 h-3" /> Add to graph
                    </button>
                  </div>
                </article>
              ))
            ) : (
              <EmptyNote>No candidate connections cleared the confidence threshold.</EmptyNote>
            )}
            <p className="telemetry text-ink-faint">Added links keep their HYPOTHESIS or INFERRED status until you accept them.</p>
          </div>
        )}
        <GoldDivider className="pt-2" />
      </div>
    </aside>
  );
};
