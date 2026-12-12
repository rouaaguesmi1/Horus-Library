import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Compass, ArrowLeftRight, Repeat } from 'lucide-react';
import { GraphNode, PathfinderResult, PathfinderStep } from '../../lib/types';
import { api, errorMessage } from '../../lib/api';
import { ChamberHeader, EpistemicBadge, EyeLoader, TempleEmpty, EPISTEMIC_COLOR } from '../brand/primitives';

interface PathfinderViewerProps {
  nodes: GraphNode[];
  onSelectNode: (node: GraphNode) => void;
  /** Set from the command palette or elsewhere; a new nonce triggers a run. */
  request?: { sourceId: string; targetId: string; nonce: number } | null;
}

const DEFAULT_SOURCE = 'field:cybernetics';
const DEFAULT_TARGET = 'concept:ai_agent';

// Entities worth tracing between: skip personal notes and author records
const TRACEABLE_EXCLUDE = new Set(['Note', 'Author', 'Tag', 'Keyword']);

const pretty = (relation: string) => relation.replace(/_/g, ' ').toLowerCase();

/** How each kind of link is drawn along the journey: certainty is never implied by style. */
const SEGMENT_STYLE: Record<string, React.CSSProperties> = {
  VERIFIED: { borderLeft: `2px solid ${EPISTEMIC_COLOR.VERIFIED}`, boxShadow: '-3px 0 10px -4px rgba(230,201,121,0.6)' },
  INFERRED: { borderLeft: `2px solid ${EPISTEMIC_COLOR.INFERRED}` },
  HYPOTHESIS: { borderLeft: `2px dashed ${EPISTEMIC_COLOR.HYPOTHESIS}` },
  SPECULATION: { borderLeft: `2px dotted ${EPISTEMIC_COLOR.SPECULATION}` },
  USER_DEFINED: { borderLeft: `2px dashed ${EPISTEMIC_COLOR.USER_DEFINED}` },
};

/* An origin or destination: an illuminated sun on the line of the journey. */
const Anchor: React.FC<{ node: GraphNode; role: 'Origin' | 'Destination'; onSelect: (n: GraphNode) => void }> = ({ node, role, onSelect }) => (
  <div className="flex items-center gap-5">
    <div className="w-12 flex justify-center flex-shrink-0">
      <span
        className="block w-6 h-6 rounded-full"
        style={{
          background: 'radial-gradient(circle at 40% 35%, #F4DFA4, #C69B42 55%, #80602D)',
          boxShadow: '0 0 0 4px rgba(230,201,121,0.12), 0 0 28px rgba(244,223,164,0.55)',
        }}
        aria-hidden="true"
      />
    </div>
    <div className="min-w-0">
      <div className="chamber-eyebrow">{role}</div>
      <button onClick={() => onSelect(node)} className="font-display text-xl md:text-2xl text-gold-light hover:text-gold-divine text-left tracking-wide">
        {node.name}
      </button>
      <div className="telemetry text-ink-faint mt-0.5">
        {[node.temporal_anchor, node.domain, node.type].filter(Boolean).join(' · ')}
      </div>
    </div>
  </div>
);

/* A milestone reached part-way along the journey. */
const Milestone: React.FC<{ node: GraphNode; hop: number; onSelect: (n: GraphNode) => void }> = ({ node, hop, onSelect }) => (
  <div className="flex items-center gap-5">
    <div className="w-12 flex justify-center flex-shrink-0">
      <span className="w-4 h-4 rounded-full flex items-center justify-center bg-temple-black border border-gold-ancient/70 shadow-[0_0_10px_rgba(230,201,121,0.35)]" aria-hidden="true">
        <span className="w-1.5 h-1.5 rounded-full bg-gold-divine" />
      </span>
    </div>
    <div className="min-w-0">
      <div className="telemetry text-ink-faint">Milestone {hop}</div>
      <button onClick={() => onSelect(node)} className="editorial text-lg text-ink hover:text-gold-divine text-left">
        {node.name}
      </button>
      <span className="telemetry text-ink-faint ml-2">{[node.temporal_anchor, node.domain].filter(Boolean).join(' · ')}</span>
    </div>
  </div>
);

/* The stretch of road between two stations, drawn in the link's epistemic style. */
const Segment: React.FC<{ step: PathfinderStep }> = ({ step }) => {
  const status = step.edge?.epistemic_status || 'INFERRED';
  const color = EPISTEMIC_COLOR[status] || EPISTEMIC_COLOR.INFERRED;
  return (
    <div className="flex gap-5">
      <div className="w-12 flex justify-center flex-shrink-0">
        <div className="h-full min-h-[5rem]" style={SEGMENT_STYLE[status] || SEGMENT_STYLE.INFERRED} />
      </div>
      <div className="py-4 pr-2 space-y-2 min-w-0 flex-1">
        {step.edge && (
          <div className="flex items-center flex-wrap gap-2">
            <span className="telemetry uppercase tracking-[0.14em]" style={{ color }}>{pretty(step.edge.relation)}</span>
            <EpistemicBadge status={step.edge.epistemic_status} confidence={step.edge.confidence} />
            {step.traversed_against_direction && (
              <span className="telemetry flex items-center gap-1 text-ink-faint" title="The recorded relationship points the other way; the path follows it backwards.">
                <ArrowLeftRight className="w-3 h-3" /> followed in reverse
              </span>
            )}
          </div>
        )}
        <p className="editorial text-[15px] leading-relaxed text-ink-soft italic max-w-2xl">{step.transition_explanation}</p>
      </div>
    </div>
  );
};

export const PathfinderViewer: React.FC<PathfinderViewerProps> = ({ nodes, onSelectNode, request }) => {
  const [sourceId, setSourceId] = useState<string>(request?.sourceId || DEFAULT_SOURCE);
  const [targetId, setTargetId] = useState<string>(request?.targetId || DEFAULT_TARGET);
  const [maxDepth, setMaxDepth] = useState<number>(7);
  const [result, setResult] = useState<PathfinderResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const runCounter = useRef(0);
  const autoRan = useRef(false);

  const options = useMemo(() => {
    const list = nodes.filter(n => !TRACEABLE_EXCLUDE.has(n.type));
    return [...list].sort((a, b) => a.name.localeCompare(b.name));
  }, [nodes]);

  const knownIds = useMemo(() => new Set(options.map(n => n.id)), [options]);

  const runSearch = async (src: string, tgt: string) => {
    if (!src || !tgt) return;
    if (src === tgt) {
      setError('Choose two different entities.');
      setResult(null);
      return;
    }
    const runId = ++runCounter.current;
    setLoading(true);
    setError(null);
    try {
      const res = await api.findIntellectualPath(src, tgt, maxDepth);
      if (runId === runCounter.current) setResult(res);
    } catch (e) {
      if (runId === runCounter.current) {
        setResult(null);
        setError(errorMessage(e));
      }
    } finally {
      if (runId === runCounter.current) setLoading(false);
    }
  };

  // Run on external requests (command palette)
  useEffect(() => {
    if (!request) return;
    setSourceId(request.sourceId);
    setTargetId(request.targetId);
    autoRan.current = true;
    runSearch(request.sourceId, request.targetId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request?.nonce]);

  // Run the default example once, as soon as the graph is available
  useEffect(() => {
    if (autoRan.current || nodes.length === 0) return;
    autoRan.current = true;
    const src = knownIds.has(sourceId) ? sourceId : options[0]?.id;
    const tgt = knownIds.has(targetId) ? targetId : options[options.length - 1]?.id;
    if (src && tgt) {
      setSourceId(src);
      setTargetId(tgt);
      runSearch(src, tgt);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nodes.length]);

  const renderSelect = (id: string, value: string, onChange: (v: string) => void) => (
    <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className="field-rite w-full">
      {!knownIds.has(value) && value && <option value={value}>{value}</option>}
      {options.map(n => (
        <option key={n.id} value={n.id}>
          {n.name}{n.temporal_anchor ? ` (${n.temporal_anchor})` : ''} · {n.domain}
        </option>
      ))}
    </select>
  );

  const steps = result?.success ? result.steps || [] : [];

  return (
    <div className="w-full h-full flex flex-col overflow-hidden text-ink">
      <ChamberHeader numeral="III" name="Pathfinder" title="Trace the lineage of an idea">
        <form
          className="flex flex-wrap items-end gap-x-5 gap-y-3"
          onSubmit={(e) => { e.preventDefault(); runSearch(sourceId, targetId); }}
        >
          <div className="flex-1 min-w-[200px]">
            <label htmlFor="pf-origin" className="field-label">Origin</label>
            {renderSelect('pf-origin', sourceId, setSourceId)}
          </div>
          <button
            type="button"
            onClick={() => { setSourceId(targetId); setTargetId(sourceId); }}
            title="Swap origin and destination"
            aria-label="Swap origin and destination"
            className="btn-seal btn-seal--sm mb-0.5"
          >
            <Repeat className="w-3.5 h-3.5" />
          </button>
          <div className="flex-1 min-w-[200px]">
            <label htmlFor="pf-dest" className="field-label">Destination</label>
            {renderSelect('pf-dest', targetId, setTargetId)}
          </div>
          <div className="w-20">
            <label htmlFor="pf-hops" className="field-label">Max hops</label>
            <select id="pf-hops" value={maxDepth} onChange={(e) => setMaxDepth(parseInt(e.target.value, 10))} className="field-rite w-full">
              {[3, 4, 5, 6, 7, 8, 10].map(d => <option key={d} value={d}>{d}</option>)}
            </select>
          </div>
          <button type="submit" disabled={loading} className="btn-rite btn-rite--gold">
            <Compass className="w-3.5 h-3.5" />
            <span>Trace lineage</span>
          </button>
        </form>
      </ChamberHeader>

      <div className="flex-1 overflow-y-auto px-6 py-8">
        {loading ? (
          <EyeLoader label="Following documented relationships" />
        ) : result?.success && steps.length > 0 ? (
          <div className="max-w-3xl mx-auto animate-rise">
            <p className="editorial text-lg text-ink-soft leading-relaxed mb-2">{result.trajectory_summary}</p>
            <div className="telemetry text-ink-faint flex flex-wrap gap-x-5 mb-2">
              <span>{result.total_hops} hop{result.total_hops === 1 ? '' : 's'}</span>
              {result.path_confidence != null && <span>path confidence {Math.round(result.path_confidence * 100)}%</span>}
            </div>
            {result.contains_unverified_links && (
              <p className="text-sm text-epistemic-hypothesis mb-2">
                This journey relies on at least one link that is not verified (drawn dashed or in violet). Inspect those stretches before citing it.
              </p>
            )}

            <div className="mt-8">
              <Anchor node={steps[0].from_node} role="Origin" onSelect={onSelectNode} />
              {steps.map((step, idx) => (
                <React.Fragment key={idx}>
                  <Segment step={step} />
                  {idx < steps.length - 1
                    ? <Milestone node={step.to_node} hop={idx + 1} onSelect={onSelectNode} />
                    : <Anchor node={step.to_node} role="Destination" onSelect={onSelectNode} />}
                </React.Fragment>
              ))}
            </div>

            <div className="mt-10 flex flex-wrap gap-x-5 gap-y-1 telemetry text-ink-faint">
              <span><span style={{ color: EPISTEMIC_COLOR.VERIFIED }}>━</span> verified</span>
              <span><span style={{ color: EPISTEMIC_COLOR.INFERRED }}>━</span> inferred</span>
              <span><span style={{ color: EPISTEMIC_COLOR.HYPOTHESIS }}>╍</span> hypothesis</span>
              <span><span style={{ color: EPISTEMIC_COLOR.SPECULATION }}>┈</span> speculation</span>
              <span><span style={{ color: EPISTEMIC_COLOR.USER_DEFINED }}>╍</span> researcher-defined</span>
            </div>
          </div>
        ) : (
          <TempleEmpty
            glyph={error ? '𓁹' : '𓂻'}
            title={error ? 'The path could not be traced' : result ? 'No documented path' : 'Trace an intellectual lineage'}
          >
            <p>{error || result?.message || result?.error || 'Choose an origin and a destination to see how one idea led to the other through recorded relationships.'}</p>

            {result?.hypothesis && (
              <div className="mt-6 text-left p-4 rounded-2xl border border-dashed border-epistemic-hypothesis/50 bg-[rgba(216,154,66,0.05)] space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="chamber-eyebrow !text-epistemic-hypothesis">Possible bridge · unverified</span>
                  <EpistemicBadge status={result.hypothesis.epistemic_status} confidence={result.hypothesis.confidence} />
                </div>
                <button onClick={() => result.hypothesis && onSelectNode(result.hypothesis.bridge_node)} className="editorial text-lg text-ink hover:text-gold-divine">
                  {result.hypothesis.bridge_node.name}
                </button>
                <p className="editorial italic text-ink-soft">{result.hypothesis.reasoning}</p>
              </div>
            )}

            {result && !result.success && (
              <p className="telemetry text-ink-faint pt-3">Try more hops, or harvest literature on both topics to fill the gap.</p>
            )}
          </TempleEmpty>
        )}
      </div>
    </div>
  );
};
