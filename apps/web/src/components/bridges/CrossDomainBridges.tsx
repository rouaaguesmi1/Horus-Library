import React, { useState, useEffect, useRef, useMemo } from 'react';
import { ArrowLeftRight } from 'lucide-react';
import { CrossDomainBridge, GraphNode } from '../../lib/types';
import { api, errorMessage } from '../../lib/api';
import { ChamberHeader, EyeLoader, TempleEmpty } from '../brand/primitives';

interface CrossDomainBridgesProps {
  onSelectNode: (node: GraphNode) => void;
  /** Set from the command palette; a new nonce applies the domains and runs. */
  request?: { domainA: string; domainB: string; nonce: number } | null;
}

const FALLBACK_DOMAINS = ['Cognitive Science', 'Deep Learning', 'Cybernetics', 'Mathematics', 'Neuroscience', 'Reinforcement Learning'];

const SIGN: Record<string, string> = {
  Paper: '𓏛', Concept: '𓂀', MathematicalConcept: '𓍢', Theorem: '𓍢', Equation: '𓍢', Algorithm: '𓊽', Method: '𓊽',
  Model: '𓊽', Architecture: '𓊽', Field: '𓇳', Subfield: '𓇳', BiologicalConcept: '𓆣', CognitiveConcept: '𓅝',
  PhilosophicalConcept: '𓆄', Author: '𓀀', Researcher: '𓀀'
};

// Observatory geometry (SVG user units; the drawing scales to the chamber)
const W = 1000;
const BANK = 210;          // width of each bank
const FOOT_L = BANK + 18;  // where arches meet the left bank
const FOOT_R = W - BANK - 18;
const TOP = 110;
const ROW = 92;

const truncate = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

export const CrossDomainBridges: React.FC<CrossDomainBridgesProps> = ({ onSelectNode, request }) => {
  const [domainA, setDomainA] = useState<string>(request?.domainA || 'Cognitive Science');
  const [domainB, setDomainB] = useState<string>(request?.domainB || 'Deep Learning');
  const [bridges, setBridges] = useState<CrossDomainBridge[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [availableDomains, setAvailableDomains] = useState<string[]>(FALLBACK_DOMAINS);
  const [focus, setFocus] = useState<number | null>(null);
  const runCounter = useRef(0);

  useEffect(() => {
    api.getDomains()
      .then(res => {
        const names = res.domains.filter(d => d.count > 0 && d.name).map(d => d.name).sort();
        if (names.length) setAvailableDomains(names);
      })
      .catch(console.error);
  }, []);

  useEffect(() => {
    if (!request) return;
    setDomainA(request.domainA);
    setDomainB(request.domainB);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request?.nonce]);

  useEffect(() => {
    setFocus(null);
    if (domainA.toLowerCase() === domainB.toLowerCase()) {
      setBridges([]);
      setError('Choose two different domains.');
      return;
    }
    const runId = ++runCounter.current;
    setLoading(true);
    setError(null);
    api.findCrossDomainBridges(domainA, domainB)
      .then(res => { if (runId === runCounter.current) setBridges((res.bridges || []).slice(0, 8)); })
      .catch(e => { if (runId === runCounter.current) { setBridges([]); setError(errorMessage(e)); } })
      .finally(() => { if (runId === runCounter.current) setLoading(false); });
  }, [domainA, domainB]);

  const domainOptions = Array.from(new Set([...availableDomains, domainA, domainB]));
  const maxStrength = Math.max(1e-9, ...bridges.map(b => b.bridge_strength));
  const height = TOP + Math.max(1, bridges.length) * ROW + 70;

  // Pylons: the entities on each bank that the bridges actually rest on
  const pylons = useMemo(() => {
    const side = (key: 'connected_domain_a' | 'connected_domain_b') => {
      const names = Array.from(new Set(bridges.flatMap(b => b[key])));
      const usable = height - TOP - 50;
      return new Map(names.map((n, i) => [n, TOP - 10 + ((i + 0.5) / Math.max(1, names.length)) * usable]));
    };
    return { a: side('connected_domain_a'), b: side('connected_domain_b') };
  }, [bridges, height]);

  const footY = (i: number) => TOP + i * ROW + 40;

  return (
    <div className="w-full h-full flex flex-col overflow-hidden">
      <ChamberHeader numeral="IV" name="The Bridge Observatory" title="Where two disciplines meet">
        <div className="flex items-end gap-6 flex-wrap">
          <label className="min-w-[200px]">
            <span className="field-label">Western bank</span>
            <select value={domainA} onChange={(e) => setDomainA(e.target.value)} className="field-rite editorial !text-[17px]">
              {domainOptions.map(d => <option key={d} value={d}>{d}</option>)}
            </select>
          </label>
          <button onClick={() => { setDomainA(domainB); setDomainB(domainA); }} className="btn-seal mb-0.5" title="Exchange the banks" aria-label="Swap domains">
            <ArrowLeftRight className="w-4 h-4" strokeWidth={1.5} />
          </button>
          <label className="min-w-[200px]">
            <span className="field-label">Eastern bank</span>
            <select value={domainB} onChange={(e) => setDomainB(e.target.value)} className="field-rite editorial !text-[17px]">
              {domainOptions.map(d => <option key={d} value={d}>{d}</option>)}
            </select>
          </label>
          <span className="telemetry text-ink-faint ml-auto pb-1">
            {loading ? 'surveying…' : `${bridges.length} bridge${bridges.length === 1 ? '' : 's'} found`}
          </span>
        </div>
      </ChamberHeader>

      <div className="flex-1 min-h-0 overflow-y-auto">
        {loading ? (
          <EyeLoader label="Surveying the river between them" />
        ) : error || bridges.length === 0 ? (
          <TempleEmpty glyph="𓈖" title={error ? 'The survey failed' : 'No bridge spans this river yet'}>
            {error || 'No single entity is linked to both disciplines. The Pathfinder can trace a longer route between them, or harvest literature that spans both fields.'}
          </TempleEmpty>
        ) : (
          <div className="px-6 py-4">
            <svg viewBox={`0 0 ${W} ${height}`} className="w-full h-auto max-h-[70vh]" role="img" aria-label={`Bridges between ${domainA} and ${domainB}`}>
              <defs>
                <linearGradient id="bank-l" x1="0" x2="1"><stop offset="0" stopColor="#130B20" stopOpacity="0.9" /><stop offset="1" stopColor="#1B1029" stopOpacity="0.2" /></linearGradient>
                <linearGradient id="bank-r" x1="1" x2="0"><stop offset="0" stopColor="#130B20" stopOpacity="0.9" /><stop offset="1" stopColor="#1B1029" stopOpacity="0.2" /></linearGradient>
                <linearGradient id="arch-gold" x1="0" x2="1"><stop offset="0" stopColor="#80602D" /><stop offset="0.5" stopColor="#F4DFA4" /><stop offset="1" stopColor="#80602D" /></linearGradient>
              </defs>

              {/* banks */}
              <rect x="0" y="40" width={BANK} height={height - 60} fill="url(#bank-l)" rx="18" />
              <rect x={W - BANK} y="40" width={BANK} height={height - 60} fill="url(#bank-r)" rx="18" />
              <line x1={BANK} y1="40" x2={BANK} y2={height - 20} stroke="#E6C979" strokeOpacity="0.35" />
              <line x1={W - BANK} y1="40" x2={W - BANK} y2={height - 20} stroke="#E6C979" strokeOpacity="0.35" />
              <text x={BANK / 2} y="28" textAnchor="middle" fill="#E9E1CF" fontFamily="Cinzel, serif" fontSize="15" letterSpacing="3">{domainA.toUpperCase()}</text>
              <text x={W - BANK / 2} y="28" textAnchor="middle" fill="#E9E1CF" fontFamily="Cinzel, serif" fontSize="15" letterSpacing="3">{domainB.toUpperCase()}</text>

              {/* the river between the disciplines */}
              {[0, 1, 2, 3, 4, 5].map(k => (
                <path key={k} className="river-wave"
                  d={`M ${BANK + 30 + k * 14} 50 C ${W / 2 - 80} ${height * 0.35}, ${W / 2 + 80} ${height * 0.65}, ${W - BANK - 30 - (5 - k) * 14} ${height - 30}`}
                  fill="none" stroke="#9874D1" strokeOpacity={0.05 + k * 0.012} strokeWidth="1" strokeDasharray="6 10"
                  style={{ animationDelay: `${k * -1.3}s` }} />
              ))}

              {/* pylons */}
              {Array.from(pylons.a.entries()).map(([name, y]) => {
                const lit = focus !== null && bridges[focus].connected_domain_a.includes(name);
                return (
                  <g key={`a-${name}`}>
                    <rect x={BANK - 10} y={y - 9} width="6" height="18" rx="1.5" fill={lit ? '#F4DFA4' : '#80602D'} />
                    <text x={BANK - 18} y={y + 4} textAnchor="end" fill={lit ? '#F4DFA4' : '#B9AE97'} fontSize="12.5" fontFamily="'Cormorant Garamond', serif">{truncate(name, 26)}</text>
                  </g>
                );
              })}
              {Array.from(pylons.b.entries()).map(([name, y]) => {
                const lit = focus !== null && bridges[focus].connected_domain_b.includes(name);
                return (
                  <g key={`b-${name}`}>
                    <rect x={W - BANK + 4} y={y - 9} width="6" height="18" rx="1.5" fill={lit ? '#F4DFA4' : '#80602D'} />
                    <text x={W - BANK + 18} y={y + 4} textAnchor="start" fill={lit ? '#F4DFA4' : '#B9AE97'} fontSize="12.5" fontFamily="'Cormorant Garamond', serif">{truncate(name, 26)}</text>
                  </g>
                );
              })}

              {/* arches */}
              {bridges.map((b, i) => {
                const fy = footY(i);
                const strength = b.bridge_strength / maxStrength;
                const keystoneY = fy - 52 - strength * 18;
                const midX = W / 2;
                const textual = b.evidence_type === 'TEXTUAL_MENTION';
                const lit = focus === i;
                const dim = focus !== null && !lit;
                const archPath = `M ${FOOT_L} ${fy} Q ${midX} ${keystoneY - (keystoneY - fy) * 0.9 - 40} ${FOOT_R} ${fy}`;
                return (
                  <g key={b.bridge_node.id} opacity={dim ? 0.25 : 1} style={{ transition: 'opacity 0.5s' }}
                    onMouseEnter={() => setFocus(i)} onMouseLeave={() => setFocus(null)}>
                    {/* tethers to the pylons this bridge rests on */}
                    {b.connected_domain_a.map(n => pylons.a.has(n) && (
                      <path key={`ta-${n}`} d={`M ${BANK - 4} ${pylons.a.get(n)} C ${BANK + 6} ${pylons.a.get(n)}, ${FOOT_L - 8} ${fy}, ${FOOT_L} ${fy}`} fill="none" stroke="#E6C979" strokeOpacity={lit ? 0.8 : 0.18} strokeWidth="0.8" />
                    ))}
                    {b.connected_domain_b.map(n => pylons.b.has(n) && (
                      <path key={`tb-${n}`} d={`M ${W - BANK + 4} ${pylons.b.get(n)} C ${W - BANK - 6} ${pylons.b.get(n)}, ${FOOT_R + 8} ${fy}, ${FOOT_R} ${fy}`} fill="none" stroke="#E6C979" strokeOpacity={lit ? 0.8 : 0.18} strokeWidth="0.8" />
                    ))}
                    {/* the span and its reflection in the river */}
                    <path d={archPath} fill="none" stroke="url(#arch-gold)" strokeWidth={1.2 + strength * 3.2} strokeLinecap="round" strokeDasharray={textual ? '7 6' : undefined} />
                    <path d={archPath} fill="none" stroke="#E6C979" strokeOpacity="0.06" strokeWidth={10} transform={`translate(0 ${2 * fy}) scale(1 -1)`} />
                    <circle cx={FOOT_L} cy={fy} r="3" fill="#E6C979" />
                    <circle cx={FOOT_R} cy={fy} r="3" fill="#E6C979" />
                    {/* keystone: the bridging entity */}
                    <g className="cursor-pointer" onClick={() => onSelectNode(b.bridge_node)} role="button" tabIndex={0}
                      onKeyDown={(e) => { if (e.key === 'Enter') onSelectNode(b.bridge_node); }} aria-label={`Open ${b.bridge_node.name}`}>
                      <circle cx={midX} cy={(fy + keystoneY - (keystoneY - fy) * 0.9 - 40) / 2 + 2} r="15" fill="#0C0812" stroke={lit ? '#F4DFA4' : '#C69B42'} strokeWidth={lit ? 1.6 : 1} />
                      <text x={midX} y={(fy + keystoneY - (keystoneY - fy) * 0.9 - 40) / 2 + 8} textAnchor="middle" fontSize="15" fill={lit ? '#F4DFA4' : '#E6C979'} fontFamily="'Noto Sans Egyptian Hieroglyphs','Segoe UI Historic',serif">{SIGN[b.bridge_node.type] || '𓋹'}</text>
                      <text x={midX} y={(fy + keystoneY - (keystoneY - fy) * 0.9 - 40) / 2 - 20} textAnchor="middle" fontSize="15" fill={lit ? '#F4DFA4' : '#E9E1CF'} fontFamily="'Cormorant Garamond', serif" fontWeight="600">
                        {truncate(b.bridge_node.name, 46)}{b.bridge_node.temporal_anchor ? ` · ${b.bridge_node.temporal_anchor}` : ''}
                      </text>
                    </g>
                  </g>
                );
              })}
            </svg>

            {/* The survey: each bridge as an inscription */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-10 gap-y-5 mt-4 max-w-5xl mx-auto">
              {bridges.map((b, i) => (
                <button key={b.bridge_node.id} onClick={() => onSelectNode(b.bridge_node)} onMouseEnter={() => setFocus(i)} onMouseLeave={() => setFocus(null)}
                  className="inscription text-left group">
                  <div className="flex items-baseline gap-2 flex-wrap">
                    <span className="font-glyph text-gold-ancient">{SIGN[b.bridge_node.type] || '𓋹'}</span>
                    <span className="editorial text-[18px] text-ink group-hover:text-gold-light transition-colors">{b.bridge_node.name}</span>
                    {b.bridge_node.temporal_anchor && <span className="telemetry text-gold-ancient">{b.bridge_node.temporal_anchor}</span>}
                  </div>
                  <div className="telemetry text-ink-faint mt-0.5">
                    {b.bridge_node.type} · strength {b.bridge_strength.toFixed(2)} ·{' '}
                    <span className={b.evidence_type === 'TEXTUAL_MENTION' ? 'text-epistemic-hypothesis' : 'text-gold-divine'}>
                      {b.evidence_type === 'TEXTUAL_MENTION' ? 'rests on shared terms only (weaker)' : 'linked to both banks in the graph'}
                    </span>
                  </div>
                  <p className="text-[13px] text-ink-soft mt-1 line-clamp-2 leading-relaxed">{b.bridge_node.description}</p>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
