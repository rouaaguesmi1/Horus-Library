import React, { useEffect, useRef, useState, useMemo, useCallback } from 'react';
import ForceGraph2D from 'react-force-graph-2d';
import { ZoomIn, ZoomOut, Maximize2, RefreshCw, Wind, Search } from 'lucide-react';
import { GraphData, GraphNode, GraphEdge } from '../../lib/types';
import { HIEROGLYPH_FONT } from '../brand/TempleAtmosphere';
import { EPISTEMIC_COLOR } from '../brand/primitives';

interface KnowledgeGraphViewerProps {
  graphData: GraphData;
  selectedNodeId: string | null;
  onSelectNode: (node: GraphNode) => void;
  onSelectEdge?: (edge: GraphEdge) => void;
  onRefresh?: () => void;
}

/* ─── Visual language ──────────────────────────────────────────────────── */

// Each kind of entity carries its own sign
const TYPE_GLYPH: Record<string, string> = {
  Paper: '𓏛', Book: '𓏛', Patent: '𓏛', Source: '𓏛', Citation: '𓏛',
  Author: '𓀀', Researcher: '𓀀',
  Institution: '𓉐', Organization: '𓉐', SchoolOfThought: '𓉐',
  Concept: '𓂀', Claim: '𓂀', Hypothesis: '𓂀', Question: '𓂀',
  MathematicalConcept: '𓍢', Theorem: '𓍢', Equation: '𓍢',
  Algorithm: '𓊽', Method: '𓊽', Model: '𓊽', Architecture: '𓊽',
  Field: '𓇳', Subfield: '𓇳', ResearchProgram: '𓇳',
  BiologicalConcept: '𓆣',
  CognitiveConcept: '𓅝',
  PhilosophicalConcept: '𓆄',
  Event: '𓇯', HistoricalPeriod: '𓇯',
  Note: '𓏞', AgentDiscovery: '𓏞',
  Experiment: '𓌀', Result: '𓌀', Dataset: '𓈖', Benchmark: '𓈖', Technology: '𓊹', Software: '𓊹'
};

// The light each kind of body gives off. Gold is kept for mathematics and fields: the load-bearing ideas.
const TYPE_LIGHT: Record<string, string> = {
  Paper: '#E9E1CF', Book: '#E9E1CF', Patent: '#E9E1CF', Source: '#E9E1CF', Citation: '#E9E1CF',
  Author: '#C69B42', Researcher: '#C69B42', Institution: '#C69B42', Organization: '#C69B42',
  Concept: '#B99AE8', Claim: '#B99AE8', CognitiveConcept: '#B99AE8', PhilosophicalConcept: '#B99AE8', Question: '#B99AE8',
  MathematicalConcept: '#E6C979', Theorem: '#E6C979', Equation: '#E6C979',
  Algorithm: '#F4DFA4', Method: '#F4DFA4', Model: '#F4DFA4', Architecture: '#F4DFA4',
  Field: '#F4DFA4', Subfield: '#F4DFA4', ResearchProgram: '#F4DFA4',
  BiologicalConcept: '#75CBA4',
  Note: '#8E86A0', AgentDiscovery: '#8E86A0',
};

const LINK_DASH: Record<string, number[] | null> = {
  VERIFIED: null, USER_DEFINED: [6, 2, 1, 2], INFERRED: null, HYPOTHESIS: [4, 3], SPECULATION: [1.5, 3]
};

const hexToRgba = (hex: string, a: number) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
};

const endpointId = (end: any): string => (typeof end === 'object' && end !== null ? end.id : end);

const STATUS_FILTERS = [
  { value: 'ALL', label: 'All relationships' },
  { value: 'VERIFIED', label: 'Verified' },
  { value: 'USER_DEFINED', label: 'Researcher-defined' },
  { value: 'INFERRED', label: 'Inferred' },
  { value: 'HYPOTHESIS', label: 'Hypotheses' },
  { value: 'SPECULATION', label: 'Speculation' },
  { value: 'REJECTED', label: 'Rejected by you' },
];

export const KnowledgeGraphViewer: React.FC<KnowledgeGraphViewerProps> = ({
  graphData,
  selectedNodeId,
  onSelectNode,
  onSelectEdge,
  onRefresh
}) => {
  const fgRef = useRef<any>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  // Keep the same node objects between renders so the layout keeps positions when filters change
  const nodeCache = useRef<Map<string, any>>(new Map());
  const [dimensions, setDimensions] = useState({ width: 800, height: 600 });

  const [domainFilter, setDomainFilter] = useState<string>('ALL');
  const [epistemicFilter, setEpistemicFilter] = useState<string>('ALL');
  const [minConfidence, setMinConfidence] = useState<number>(0.0);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [hoverNode, setHoverNode] = useState<any>(null);
  const reduceMotion = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches, []);
  // The view is framed once the layout first settles, and again when the set of bodies shown changes
  const framedFor = useRef<string>('');

  useEffect(() => {
    if (!containerRef.current) return;
    const updateSize = () => {
      if (containerRef.current) {
        setDimensions({ width: containerRef.current.clientWidth || 800, height: containerRef.current.clientHeight || 600 });
      }
    };
    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

  const availableDomains = useMemo(() => {
    const set = new Set<string>();
    graphData.nodes.forEach(n => n.domain && set.add(n.domain));
    return Array.from(set).sort();
  }, [graphData.nodes]);

  // Domain and search filter entities; epistemic status and certainty filter relationships,
  // because statuses describe claims about links, not the entities themselves.
  const filteredData = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const nodes = graphData.nodes.filter(n => {
      if (domainFilter !== 'ALL' && (n.domain || '').toLowerCase() !== domainFilter.toLowerCase()) return false;
      if (query && !n.name.toLowerCase().includes(query)) return false;
      return true;
    });

    const nodeIds = new Set(nodes.map(n => n.id));
    const edges = graphData.edges.filter(e => {
      const src = endpointId(e.source);
      const tgt = endpointId(e.target);
      if (!nodeIds.has(src) || !nodeIds.has(tgt)) return false;
      if (epistemicFilter === 'REJECTED') return Boolean(e.metadata?.rejected);
      if (epistemicFilter !== 'ALL' && e.epistemic_status !== epistemicFilter) return false;
      if (e.confidence < minConfidence) return false;
      return true;
    });

    const cache = nodeCache.current;
    const liveIds = new Set(graphData.nodes.map(n => n.id));
    Array.from(cache.keys()).forEach(id => { if (!liveIds.has(id)) cache.delete(id); });

    return {
      nodes: nodes.map(n => {
        const existing = cache.get(n.id);
        if (existing) return Object.assign(existing, n);
        const fresh = { ...n };
        cache.set(n.id, fresh);
        return fresh;
      }),
      links: edges.map(e => ({ ...e, source: endpointId(e.source), target: endpointId(e.target) }))
    };
  }, [graphData, domainFilter, epistemicFilter, minConfidence, searchQuery]);

  // Give the bodies room: stronger repulsion and longer links than the library defaults
  useEffect(() => {
    const fg = fgRef.current;
    if (!fg) return;
    fg.d3Force('charge')?.strength(-110).distanceMax(420);
    fg.d3Force('link')?.distance(46);
  }, [filteredData]);

  // Importance: PageRank relative to the brightest body currently shown (0..1)
  const importance = useMemo(() => {
    const max = Math.max(1e-9, ...filteredData.nodes.map((n: any) => n.pagerank || 0));
    const map = new Map<string, number>();
    filteredData.nodes.forEach((n: any) => map.set(n.id, Math.sqrt((n.pagerank || 0) / max)));
    return map;
  }, [filteredData]);

  // Label priority: brightest bodies first
  const labelOrder = useMemo(
    () => [...filteredData.nodes].sort((a: any, b: any) => (importance.get(b.id) || 0) - (importance.get(a.id) || 0)),
    [filteredData, importance]
  );

  const highlight = useMemo(() => {
    const ids = new Set<string>();
    if (!selectedNodeId) return ids;
    ids.add(selectedNodeId);
    filteredData.links.forEach((l: any) => {
      const s = endpointId(l.source);
      const t = endpointId(l.target);
      if (s === selectedNodeId) ids.add(t);
      if (t === selectedNodeId) ids.add(s);
    });
    return ids;
  }, [filteredData, selectedNodeId]);

  const isHighlightedLink = useCallback((link: any) => {
    if (!selectedNodeId) return false;
    return endpointId(link.source) === selectedNodeId || endpointId(link.target) === selectedNodeId;
  }, [selectedNodeId]);

  const handleLinkClick = useCallback((link: any) => {
    if (!onSelectEdge) return;
    const { source, target, index, __indexColor, __controlPoints, __photons, ...rest } = link;
    onSelectEdge({ ...rest, source: endpointId(source), target: endpointId(target) } as GraphEdge);
  }, [onSelectEdge]);

  useEffect(() => {
    if (selectedNodeId && fgRef.current) {
      const node = nodeCache.current.get(selectedNodeId);
      if (node && node.x !== undefined) {
        fgRef.current.centerAt(node.x, node.y, 900);
        fgRef.current.zoom(Math.max(fgRef.current.zoom(), 2), 900);
      }
    }
  }, [selectedNodeId]);

  const radiusOf = useCallback((node: any) => {
    const imp = importance.get(node.id) || 0;
    return 3 + imp * 6 + (node.id === selectedNodeId ? 2 : 0);
  }, [importance, selectedNodeId]);

  /* ─── Painting ─────────────────────────────────────────────────────── */

  const paintNode = useCallback((node: any, ctx: CanvasRenderingContext2D, globalScale: number) => {
    // A body the simulation has not placed yet is skipped: one bad frame must not blank the cosmos
    if (!Number.isFinite(node.x) || !Number.isFinite(node.y)) return;
    const t = reduceMotion ? 0 : performance.now();
    const isSelected = node.id === selectedNodeId;
    const isHovered = hoverNode?.id === node.id;
    const imp = importance.get(node.id) || 0;
    const r = radiusOf(node) + (isHovered ? 1 : 0);
    const light = TYPE_LIGHT[node.type] || '#E9E1CF';
    const subdued = selectedNodeId !== null && !highlight.has(node.id);

    ctx.globalAlpha = subdued ? 0.22 : 1;

    // Glow scales with importance: most bodies barely shine, the great ones radiate
    const glowR = r * (1.8 + imp * 2.6) + (isSelected ? 10 : 0);
    const glow = ctx.createRadialGradient(node.x, node.y, r * 0.4, node.x, node.y, glowR);
    glow.addColorStop(0, hexToRgba(isSelected ? '#F4DFA4' : light, 0.18 + imp * 0.3 + (isSelected ? 0.35 : 0)));
    glow.addColorStop(1, hexToRgba(light, 0));
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(node.x, node.y, glowR, 0, Math.PI * 2);
    ctx.fill();

    // Orbit around the most central bodies
    if (imp > 0.55 && !subdued) {
      ctx.save();
      ctx.translate(node.x, node.y);
      ctx.rotate(t * 0.00015 + (node.index || 0));
      ctx.strokeStyle = hexToRgba(light, 0.28);
      ctx.lineWidth = 0.6 / Math.max(globalScale, 0.6);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 2.3, r * 1.15, 0, 0, Math.PI * 2);
      ctx.stroke();
      const a = t * 0.0008 + (node.index || 0);
      ctx.fillStyle = hexToRgba(light, 0.8);
      ctx.beginPath();
      ctx.arc(Math.cos(a) * r * 2.3, Math.sin(a) * r * 1.15, 0.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Crown of sun rays around the chosen body
    if (isSelected) {
      ctx.save();
      ctx.translate(node.x, node.y);
      ctx.rotate(t * 0.00035);
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const inner = r + 3;
        const outer = r + 9 + 2.5 * Math.sin(t * 0.003 + i);
        ctx.strokeStyle = `rgba(244, 223, 164, ${i % 2 ? 0.3 : 0.75})`;
        ctx.lineWidth = i % 2 ? 0.6 : 1.2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
        ctx.lineTo(Math.cos(a) * outer, Math.sin(a) * outer);
        ctx.stroke();
      }
      ctx.restore();
    }

    // The body
    ctx.beginPath();
    ctx.arc(node.x, node.y, r, 0, Math.PI * 2);
    ctx.fillStyle = '#0C0812';
    ctx.fill();
    ctx.lineWidth = (isSelected ? 1.6 : 1) / Math.max(globalScale * 0.6, 0.6);
    ctx.strokeStyle = isSelected ? '#F4DFA4' : hexToRgba(light, 0.55 + imp * 0.45);
    // entities that are themselves only hypothesised get a broken outline
    if (node.epistemic_status === 'HYPOTHESIS' || node.epistemic_status === 'SPECULATION') ctx.setLineDash([1.5, 1.5]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Its sign
    if (r * globalScale > 6) {
      ctx.font = `${r * 1.25}px ${HIEROGLYPH_FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = isSelected ? '#FFF6DA' : light;
      ctx.fillText(TYPE_GLYPH[node.type] || '𓋹', node.x, node.y + r * 0.05);
    } else {
      ctx.fillStyle = light;
      ctx.beginPath();
      ctx.arc(node.x, node.y, Math.max(0.8, r * 0.35), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }, [selectedNodeId, hoverNode, importance, highlight, radiusOf, reduceMotion]);

  // Labels are drawn after all bodies, in priority order, skipping any that would collide
  const paintLabels = useCallback((ctx: CanvasRenderingContext2D, globalScale: number) => {
    const placed: Array<[number, number, number, number]> = [];
    const fontPx = 11.5 / globalScale;
    ctx.font = `500 ${fontPx}px Inter, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    const budget = globalScale < 0.8 ? 10 : globalScale < 1.6 ? 30 : globalScale < 3 ? 80 : 400;

    const priority: any[] = [];
    if (selectedNodeId) { const n = nodeCache.current.get(selectedNodeId); if (n) priority.push(n); }
    if (hoverNode) priority.push(hoverNode);
    if (selectedNodeId) labelOrder.forEach((n: any) => highlight.has(n.id) && n.id !== selectedNodeId && priority.push(n));
    let general = 0;

    const tryPlace = (node: any, forced: boolean) => {
      if (!Number.isFinite(node.x) || !Number.isFinite(node.y)) return false;
      const name: string = node.name.length > 42 ? `${node.name.slice(0, 40)}…` : node.name;
      const w = ctx.measureText(name).width;
      const h = fontPx * 1.2;
      const x = node.x - w / 2;
      const y = node.y + radiusOf(node) + 3 / globalScale;
      for (const [px, py, pw, ph] of placed) {
        if (x < px + pw && x + w > px && y < py + ph && y + h > py) {
          if (!forced) return false;
        }
      }
      placed.push([x - 2 / globalScale, y, w + 4 / globalScale, h]);
      const subdued = selectedNodeId !== null && !highlight.has(node.id);
      const strong = node.id === selectedNodeId || node.id === hoverNode?.id;
      ctx.lineWidth = 3.2 / globalScale;
      ctx.strokeStyle = 'rgba(8, 6, 13, 0.92)';
      ctx.lineJoin = 'round';
      ctx.strokeText(name, node.x, y);
      ctx.fillStyle = strong ? '#F4DFA4' : subdued ? 'rgba(233,225,207,0.3)' : 'rgba(233,225,207,0.86)';
      ctx.fillText(name, node.x, y);
      return true;
    };

    const seen = new Set<string>();
    for (const n of priority) { if (!seen.has(n.id)) { seen.add(n.id); tryPlace(n, n.id === selectedNodeId || n.id === hoverNode?.id); } }
    for (const n of labelOrder) {
      if (general >= budget) break;
      if (seen.has(n.id)) continue;
      if (selectedNodeId && !highlight.has(n.id) && general >= budget / 3) break;
      if (tryPlace(n, false)) general++;
    }
  }, [labelOrder, highlight, selectedNodeId, hoverNode, radiusOf]);

  /* ─── Controls ─────────────────────────────────────────────────────── */

  const zoomBy = (f: number) => fgRef.current && fgRef.current.zoom(fgRef.current.zoom() * f, 500);
  const handleFit = () => fgRef.current && fgRef.current.zoomToFit(700, 60);
  const handleReheat = () => {
    if (fgRef.current) {
      fgRef.current.d3ReheatSimulation();
      setTimeout(handleFit, 900);
    }
  };

  const legend = [
    { label: 'Verified', status: 'VERIFIED' },
    { label: 'Inferred', status: 'INFERRED' },
    { label: 'Hypothesis', status: 'HYPOTHESIS' },
    { label: 'Speculation', status: 'SPECULATION' },
    { label: 'Yours', status: 'USER_DEFINED' },
  ];

  return (
    <div className="relative w-full h-full flex flex-col select-none overflow-hidden">
      {/* Instruments: search and filters set as inscribed lines */}
      <div className="absolute top-0 inset-x-0 z-10 px-5 pt-3 pb-6 flex items-start justify-between gap-6 pointer-events-none" style={{ background: 'linear-gradient(180deg, rgba(8,6,13,0.85), rgba(8,6,13,0))' }}>
        <div className="flex items-end gap-5 pointer-events-auto flex-wrap">
          <label className="block w-44">
            <span className="field-label">Find</span>
            <span className="flex items-center gap-1.5">
              <Search className="w-3 h-3 text-ink-faint" />
              <input type="text" placeholder="an entity…" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="field-rite" />
            </span>
          </label>
          <label className="block">
            <span className="field-label">Domain</span>
            <select value={domainFilter} onChange={(e) => setDomainFilter(e.target.value)} className="field-rite w-40">
              <option value="ALL">All domains</option>
              {availableDomains.map(d => <option key={d} value={d}>{d}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="field-label">Relationships</span>
            <select value={epistemicFilter} onChange={(e) => setEpistemicFilter(e.target.value)} className="field-rite w-40">
              {STATUS_FILTERS.map(f => <option key={f.value} value={f.value}>{f.label}</option>)}
            </select>
          </label>
          <label className="hidden xl:block w-32">
            <span className="field-label">Certainty ≥ {Math.round(minConfidence * 100)}%</span>
            <input type="range" min="0" max="0.95" step="0.05" value={minConfidence} onChange={(e) => setMinConfidence(parseFloat(e.target.value))} className="w-full accent-[#C69B42] cursor-pointer" />
          </label>
        </div>

        <div className="hidden md:flex items-center gap-3.5 pt-4 pointer-events-auto" aria-label="Legend">
          {legend.map(({ label, status }) => (
            <span key={status} className="flex items-center gap-1.5 text-[10px] tracking-wider uppercase text-ink-faint">
              <svg width="18" height="4" aria-hidden="true">
                <line x1="0" y1="2" x2="18" y2="2" stroke={EPISTEMIC_COLOR[status]} strokeWidth="1.6"
                  strokeDasharray={status === 'HYPOTHESIS' ? '4 3' : status === 'SPECULATION' ? '1.5 3' : status === 'USER_DEFINED' ? '6 2 1 2' : undefined} />
              </svg>
              {label}
            </span>
          ))}
        </div>
      </div>

      <div ref={containerRef} className="flex-1 w-full min-h-0 relative">
        <ForceGraph2D
          ref={fgRef}
          width={dimensions.width}
          height={dimensions.height}
          graphData={filteredData}
          backgroundColor="rgba(0, 0, 0, 0)"
          autoPauseRedraw={reduceMotion}
          nodeCanvasObject={paintNode}
          onRenderFramePost={paintLabels}
          nodePointerAreaPaint={(node: any, color, ctx) => {
            if (!Number.isFinite(node.x) || !Number.isFinite(node.y)) return;
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.arc(node.x, node.y, radiusOf(node) + 4, 0, 2 * Math.PI);
            ctx.fill();
          }}
          onNodeClick={(node: any) => onSelectNode(node)}
          onNodeHover={(node: any) => setHoverNode(node)}
          onLinkClick={handleLinkClick}
          linkLabel={(link: any) => `${link.relation.replace(/_/g, ' ').toLowerCase()} · ${link.epistemic_status} · ${Math.round(link.confidence * 100)}%`}
          linkColor={(link: any) => {
            if (link.metadata?.rejected) return 'rgba(126, 115, 95, 0.12)';
            const base = EPISTEMIC_COLOR[link.epistemic_status] || EPISTEMIC_COLOR.INFERRED;
            if (selectedNodeId) return hexToRgba(base, isHighlightedLink(link) ? 0.95 : 0.07);
            return hexToRgba(base, link.epistemic_status === 'VERIFIED' ? 0.32 : 0.45);
          }}
          linkWidth={(link: any) => (isHighlightedLink(link) ? 1.8 : 0.8)}
          linkLineDash={(link: any) => LINK_DASH[link.epistemic_status] ?? null}
          linkDirectionalArrowLength={(link: any) => (isHighlightedLink(link) ? 4 : 2.2)}
          linkDirectionalArrowRelPos={0.92}
          linkDirectionalArrowColor={(link: any) => hexToRgba(EPISTEMIC_COLOR[link.epistemic_status] || '#9874D1', isHighlightedLink(link) ? 0.95 : selectedNodeId ? 0.05 : 0.4)}
          linkDirectionalParticles={(link: any) => (!reduceMotion && isHighlightedLink(link) ? 2 : 0)}
          linkDirectionalParticleSpeed={0.004}
          linkDirectionalParticleWidth={2.2}
          linkDirectionalParticleColor={(link: any) => EPISTEMIC_COLOR[link.epistemic_status] || '#F4DFA4'}
          d3AlphaDecay={0.025}
          d3VelocityDecay={0.32}
          cooldownTicks={160}
          onEngineStop={() => {
            const key = `${filteredData.nodes.length}:${domainFilter}:${searchQuery}`;
            if (framedFor.current !== key && fgRef.current) {
              framedFor.current = key;
              fgRef.current.zoomToFit(reduceMotion ? 0 : 900, 70);
            }
          }}
        />

        {/* Floating instruments */}
        <div className="absolute bottom-6 right-6 flex flex-col gap-2 z-20" aria-label="Graph controls">
          <button onClick={() => zoomBy(1.35)} title="Zoom in" aria-label="Zoom in" className="btn-seal"><ZoomIn className="w-4 h-4" strokeWidth={1.5} /></button>
          <button onClick={() => zoomBy(0.72)} title="Zoom out" aria-label="Zoom out" className="btn-seal"><ZoomOut className="w-4 h-4" strokeWidth={1.5} /></button>
          <button onClick={handleFit} title="Fit the whole cosmos" aria-label="Fit to screen" className="btn-seal"><Maximize2 className="w-4 h-4" strokeWidth={1.5} /></button>
          <button onClick={handleReheat} title="Let the cosmos settle again" aria-label="Re-run layout" className="btn-seal"><Wind className="w-4 h-4" strokeWidth={1.5} /></button>
          {onRefresh && (
            <button onClick={onRefresh} title="Reload from the archive" aria-label="Reload graph" className="btn-seal"><RefreshCw className="w-4 h-4" strokeWidth={1.5} /></button>
          )}
        </div>

        <div className="absolute bottom-6 left-6 z-20 telemetry text-ink-faint">
          {filteredData.nodes.length} bodies · {filteredData.links.length} relationships
          {graphData.truncated && graphData.metrics ? ` · the ${filteredData.nodes.length} most central of ${graphData.metrics.total_nodes}` : ''}
        </div>
      </div>
    </div>
  );
};
