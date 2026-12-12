import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ZoomIn, ZoomOut } from 'lucide-react';
import { TimelineData, GraphNode, GraphEdge, TimelinePeriod } from '../../lib/types';
import { api, errorMessage } from '../../lib/api';
import { ChamberHeader, EyeLoader, TempleEmpty, EPISTEMIC_COLOR } from '../brand/primitives';

interface TimelineViewerProps {
  onSelectNode: (node: GraphNode) => void;
  selectedNodeId?: string | null;
  /** Relationships known to the app, used to draw arcs between connected discoveries. */
  edges?: GraphEdge[];
}

const START = 1940;
const END = new Date().getFullYear();
const CARD_W = 188;
const LANE_H = 86;
const LANES_PER_SIDE = 3;
const PAD_X = 80;

// Same signs as the cosmos
const SIGN: Record<string, string> = {
  Paper: '𓏛', Book: '𓏛', Author: '𓀀', Researcher: '𓀀', Concept: '𓂀', MathematicalConcept: '𓍢', Theorem: '𓍢',
  Equation: '𓍢', Algorithm: '𓊽', Method: '𓊽', Model: '𓊽', Architecture: '𓊽', Field: '𓇳', Subfield: '𓇳',
  BiologicalConcept: '𓆣', CognitiveConcept: '𓅝', PhilosophicalConcept: '𓆄', Event: '𓇯', Experiment: '𓌀', Technology: '𓊹'
};

const ERA_TINTS = ['rgba(198,155,66,0.07)', 'rgba(152,116,209,0.07)', 'rgba(117,203,164,0.05)', 'rgba(216,154,66,0.07)', 'rgba(185,154,232,0.06)', 'rgba(244,223,164,0.05)'];

interface Placed { node: GraphNode; x: number; lane: number }

export const TimelineViewer: React.FC<TimelineViewerProps> = ({ onSelectNode, selectedNodeId, edges = [] }) => {
  const [data, setData] = useState<TimelineData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [era, setEra] = useState<TimelinePeriod | null>(null);
  const [domain, setDomain] = useState<string>('ALL');
  const [pxPerYear, setPxPerYear] = useState<number>(46);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    api.getTimeline(START, END)
      .then(setData)
      .catch(e => setError(errorMessage(e)));
  }, []);

  const range = era ? { start: era.start, end: era.end } : { start: START, end: END };
  const yearX = (y: number) => PAD_X + (y - range.start) * pxPerYear;
  const width = PAD_X * 2 + (range.end - range.start) * pxPerYear;
  const height = LANE_H * LANES_PER_SIDE * 2 + 80;
  const axisY = height / 2;

  const domains = useMemo(() => Array.from(new Set((data?.chronological_stream || []).map(n => n.domain))).sort(), [data]);

  // Lay discoveries out along the river: alternate above/below, first free lane wins
  const placed = useMemo<Placed[]>(() => {
    if (!data) return [];
    const events = data.chronological_stream
      .filter(n => n.temporal_anchor != null && n.temporal_anchor >= range.start && n.temporal_anchor <= range.end)
      .filter(n => domain === 'ALL' || n.domain === domain)
      .sort((a, b) => (a.temporal_anchor! - b.temporal_anchor!) || ((b.pagerank || 0) - (a.pagerank || 0)));
    const laneEnd: number[] = Array(LANES_PER_SIDE * 2).fill(-Infinity);
    const out: Placed[] = [];
    let flip = 0;
    for (const node of events) {
      const x = yearX(node.temporal_anchor!);
      // preferred order: alternate sides, nearest lane first
      const order: number[] = [];
      for (let l = 0; l < LANES_PER_SIDE; l++) {
        const above = l, below = LANES_PER_SIDE + l;
        order.push(...(flip % 2 === 0 ? [above, below] : [below, above]));
      }
      flip++;
      const lane = order.find(l => laneEnd[l] < x - 8);
      if (lane === undefined) continue; // too crowded at this zoom; zoom in to reveal
      laneEnd[lane] = x + CARD_W;
      out.push({ node, x, lane });
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, domain, era, pxPerYear]);

  const totalInRange = useMemo(() => (data?.chronological_stream || []).filter(n =>
    n.temporal_anchor != null && n.temporal_anchor >= range.start && n.temporal_anchor <= range.end && (domain === 'ALL' || n.domain === domain)
  ).length, [data, domain, range.start, range.end]);

  const laneY = (lane: number) => {
    const above = lane < LANES_PER_SIDE;
    const depth = (above ? lane : lane - LANES_PER_SIDE) + 1;
    return above ? axisY - depth * LANE_H : axisY + (depth - 1) * LANE_H + 26;
  };

  const byId = useMemo(() => new Map(placed.map(p => [p.node.id, p])), [placed]);

  // Arcs from the selected discovery to connected discoveries visible on the river
  const arcs = useMemo(() => {
    if (!selectedNodeId || !byId.has(selectedNodeId)) return [];
    const from = byId.get(selectedNodeId)!;
    return edges
      .filter(e => (e.source === selectedNodeId || e.target === selectedNodeId) && !e.metadata?.rejected)
      .map(e => {
        const otherId = e.source === selectedNodeId ? e.target : e.source;
        const to = byId.get(otherId);
        return to ? { id: e.id, from, to, status: e.epistemic_status } : null;
      })
      .filter((a): a is NonNullable<typeof a> => a !== null);
  }, [selectedNodeId, byId, edges]);

  const jumpToYear = (year: number) => {
    scrollRef.current?.scrollTo({ left: Math.max(0, yearX(year) - 120), behavior: 'smooth' });
  };

  const onWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && scrollRef.current) scrollRef.current.scrollLeft += e.deltaY;
  };

  if (error) return <TempleEmpty title="The Chronicle could not be read">{error}</TempleEmpty>;
  if (!data) return <EyeLoader label="Reading the chronicle" />;

  const decades = Object.keys(data.decades).sort().filter(d => {
    const y = parseInt(d, 10);
    return y + 9 >= range.start && y <= range.end;
  });

  return (
    <div className="w-full h-full flex flex-col overflow-hidden">
      <ChamberHeader
        numeral="II"
        name="The Chronicle"
        title={era ? `${era.name}, ${era.start}–${era.end}` : `The history of ideas, ${START}–${END}`}
        right={
          <div className="flex items-end gap-5">
            <label>
              <span className="field-label">Domain</span>
              <select value={domain} onChange={e => setDomain(e.target.value)} className="field-rite w-44">
                <option value="ALL">All domains</option>
                {domains.map(d => <option key={d} value={d}>{d}</option>)}
              </select>
            </label>
            <div className="flex items-center gap-1.5 pb-0.5">
              <button className="btn-seal btn-seal--sm" onClick={() => setPxPerYear(p => Math.max(18, p / 1.3))} aria-label="Zoom out of time"><ZoomOut className="w-3.5 h-3.5" /></button>
              <button className="btn-seal btn-seal--sm" onClick={() => setPxPerYear(p => Math.min(160, p * 1.3))} aria-label="Zoom into time"><ZoomIn className="w-3.5 h-3.5" /></button>
            </div>
          </div>
        }
      >
        {/* The eras, proportional to their length */}
        <div className="flex items-stretch h-9 w-full rounded-full overflow-hidden border border-temple-line" role="tablist" aria-label="Eras">
          <button
            role="tab"
            aria-selected={!era}
            onClick={() => setEra(null)}
            className={`px-4 text-[10px] tracking-[0.2em] uppercase transition-colors duration-500 ${!era ? 'text-gold-light bg-[rgba(230,201,121,0.1)]' : 'text-ink-faint hover:text-ink'}`}
          >
            All eras
          </button>
          {data.periods.map((p, i) => (
            <button
              key={p.name}
              role="tab"
              aria-selected={era?.name === p.name}
              onClick={() => setEra(era?.name === p.name ? null : p)}
              title={`${p.name} (${p.start}–${p.end}): ${p.description}`}
              className={`relative min-w-0 px-3 border-l border-temple-line text-left transition-colors duration-500 ${era?.name === p.name ? 'text-gold-light' : 'text-ink-soft hover:text-ink'}`}
              style={{ flex: Math.max(4, p.end - p.start), background: era?.name === p.name ? 'rgba(230,201,121,0.12)' : ERA_TINTS[i % ERA_TINTS.length] }}
            >
              <span className="block truncate editorial text-[14px] leading-none">{p.name}</span>
              <span className="block telemetry text-[9px] text-ink-faint mt-0.5">{p.start}–{p.end}</span>
            </button>
          ))}
        </div>

        {/* Decade gates */}
        <div className="flex items-center gap-1 mt-3 overflow-x-auto">
          <span className="field-label !mb-0 mr-2">Go to</span>
          {decades.map(d => (
            <button key={d} onClick={() => jumpToYear(parseInt(d, 10))} className="btn-rite btn-rite--quiet btn-rite--sm telemetry">{d}</button>
          ))}
          <span className="ml-auto telemetry text-ink-faint whitespace-nowrap pl-4">
            {placed.length} of {totalInRange} shown{placed.length < totalInRange ? ': zoom in to reveal the rest' : ''}
          </span>
        </div>
      </ChamberHeader>

      {/* The river of time */}
      <div ref={scrollRef} onWheel={onWheel} className="flex-1 min-h-0 overflow-auto relative">
        <div className="relative" style={{ width, height, minWidth: '100%' }}>
          {/* Era bands behind the river */}
          {data.periods.map((p, i) => {
            const x1 = yearX(Math.max(p.start, range.start));
            const x2 = yearX(Math.min(p.end, range.end) + 1);
            if (x2 <= x1) return null;
            return (
              <div key={p.name} className="absolute top-0 bottom-0 pointer-events-none" style={{ left: x1, width: x2 - x1, background: `linear-gradient(180deg, transparent, ${ERA_TINTS[i % ERA_TINTS.length]} 40%, ${ERA_TINTS[i % ERA_TINTS.length]} 60%, transparent)` }}>
                <div className="absolute top-3 left-3 chamber-eyebrow whitespace-nowrap opacity-70">{p.name}</div>
              </div>
            );
          })}

          <svg className="absolute inset-0 pointer-events-none" width={width} height={height} aria-hidden="true">
            <defs>
              <linearGradient id="river" x1="0" x2="1">
                <stop offset="0" stopColor="#C69B42" stopOpacity="0" />
                <stop offset="0.08" stopColor="#E6C979" stopOpacity="0.7" />
                <stop offset="0.92" stopColor="#E6C979" stopOpacity="0.7" />
                <stop offset="1" stopColor="#C69B42" stopOpacity="0" />
              </linearGradient>
            </defs>
            {/* the river itself, with a faint reflection */}
            <line x1={0} y1={axisY} x2={width} y2={axisY} stroke="url(#river)" strokeWidth="1.5" />
            <line x1={0} y1={axisY + 4} x2={width} y2={axisY + 4} stroke="url(#river)" strokeWidth="0.5" opacity="0.4" />
            {/* year ticks */}
            {Array.from({ length: range.end - range.start + 1 }, (_, i) => range.start + i).map(y => {
              const major = y % 10 === 0;
              const mid = y % 5 === 0;
              if (!major && !mid && pxPerYear < 30) return null;
              return (
                <g key={y}>
                  <line x1={yearX(y)} y1={axisY - (major ? 9 : 4)} x2={yearX(y)} y2={axisY + (major ? 9 : 4)} stroke="#E6C979" strokeOpacity={major ? 0.7 : 0.3} />
                  {(major || (mid && pxPerYear >= 30)) && (
                    <text x={yearX(y)} y={axisY + 24} textAnchor="middle" fill={major ? '#E6C979' : '#7E735F'} fontSize={major ? 12 : 10} fontFamily="'JetBrains Mono', monospace">{y}</text>
                  )}
                </g>
              );
            })}
            {/* stems from the river to each inscription */}
            {placed.map(p => {
              const y = laneY(p.lane);
              const above = p.lane < LANES_PER_SIDE;
              const selected = p.node.id === selectedNodeId;
              return <line key={p.node.id} x1={p.x} y1={axisY} x2={p.x} y2={above ? y + 58 : y} stroke={selected ? '#F4DFA4' : '#E6C979'} strokeOpacity={selected ? 0.9 : 0.22} strokeDasharray={selected ? undefined : '2 3'} />;
            })}
            {/* arcs to connected discoveries */}
            {arcs.map(a => {
              const midX = (a.from.x + a.to.x) / 2;
              const lift = Math.min(160, Math.abs(a.to.x - a.from.x) * 0.35 + 30);
              return (
                <path key={a.id} d={`M ${a.from.x} ${axisY} Q ${midX} ${axisY - lift} ${a.to.x} ${axisY}`} fill="none"
                  stroke={EPISTEMIC_COLOR[a.status] || '#9874D1'} strokeWidth="1.4" strokeOpacity="0.85"
                  strokeDasharray={a.status === 'HYPOTHESIS' ? '4 3' : a.status === 'SPECULATION' ? '1.5 3' : undefined} className="animate-fade-in" />
              );
            })}
          </svg>

          {/* the seals on the river */}
          {placed.map(p => {
            const selected = p.node.id === selectedNodeId;
            const connected = arcs.some(a => a.to.node.id === p.node.id);
            return (
              <span key={`seal-${p.node.id}`} className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full pointer-events-none transition-all duration-500"
                style={{ left: p.x, top: axisY, width: selected ? 12 : 7, height: selected ? 12 : 7, background: selected || connected ? '#F4DFA4' : '#0C0812', border: '1px solid #E6C979', boxShadow: selected ? '0 0 16px 4px rgba(244,223,164,0.6)' : connected ? '0 0 8px rgba(244,223,164,0.5)' : 'none' }} />
            );
          })}

          {/* the inscriptions */}
          {placed.map(p => {
            const y = laneY(p.lane);
            const selected = p.node.id === selectedNodeId;
            const connected = arcs.some(a => a.to.node.id === p.node.id);
            const dim = selectedNodeId && byId.has(selectedNodeId) && !selected && !connected;
            return (
              <button
                key={p.node.id}
                onClick={() => onSelectNode(p.node)}
                className="group absolute text-left transition-all duration-500 animate-fade-in"
                style={{ left: p.x - 10, top: y, width: CARD_W, opacity: dim ? 0.35 : 1 }}
                title={p.node.description}
              >
                <span className="flex items-baseline gap-2">
                  <span className="font-glyph text-[15px] leading-none" style={{ color: selected ? '#F4DFA4' : '#C69B42' }}>{SIGN[p.node.type] || '𓋹'}</span>
                  <span className={`telemetry ${selected ? 'text-gold-light' : 'text-gold-ancient'}`}>{p.node.temporal_anchor}</span>
                  <span className="text-[9px] tracking-[0.14em] uppercase text-ink-faint truncate">{p.node.domain}</span>
                </span>
                <span className={`block editorial text-[15px] leading-[1.2] mt-0.5 line-clamp-2 transition-colors duration-500 ${selected ? 'text-gold-light' : 'text-ink group-hover:text-gold-light'}`}>
                  {p.node.name}
                </span>
                {p.node.epistemic_status !== 'VERIFIED' && (
                  <span className="text-[9px] uppercase tracking-wider" style={{ color: EPISTEMIC_COLOR[p.node.epistemic_status] }}>{p.node.epistemic_status.toLowerCase()}</span>
                )}
              </button>
            );
          })}

          {placed.length === 0 && (
            <div className="absolute inset-0 flex items-center justify-center">
              <TempleEmpty title="No discoveries recorded here">Choose another era or domain, or harvest literature for this period.</TempleEmpty>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
