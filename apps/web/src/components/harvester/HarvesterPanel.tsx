import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { Square, Play, Upload, Network, X, Plus, SlidersHorizontal, ChevronDown } from 'lucide-react';
import { api, errorMessage } from '../../lib/api';
import { HarvestEvent, HarvesterStatus, GraphNode, HarvestFilters, HarvestTopic } from '../../lib/types';
import { GoldDivider } from '../brand/primitives';

/** Suggestions only: any field can be typed. Fields already in the library are offered first. */
const SUGGESTED_FIELDS = [
  'Deep Learning', 'Reinforcement Learning', 'AI Agents', 'Neurosymbolic AI', 'AI Safety & Interpretability',
  'Computer Science', 'Mathematics', 'Statistics', 'Information Theory', 'Control Theory', 'Cybernetics',
  'Neuroscience', 'Cognitive Science', 'Psychology', 'Philosophy of Mind', 'Linguistics',
  'Biology', 'Genetics', 'Molecular Biology', 'Ecology', 'Evolutionary Biology', 'Medicine', 'Immunology',
  'Pharmacology', 'Public Health', 'Chemistry', 'Physics', 'Quantum Physics', 'Astronomy', 'Earth Science',
  'Climate Science', 'Materials Science', 'Engineering', 'Robotics', 'Economics', 'Finance', 'Sociology',
  'Political Science', 'History', 'Philosophy', 'Education', 'Law',
];

/** Subjects each source understands natively; anything else is searched as words. */
const SUBJECT_HINTS = [
  'Neuroscience', 'Economics', 'Biology', 'Medicine', 'Psychology', 'Physics', 'Chemistry', 'Mathematics',
  'Computer Science', 'Philosophy', 'Sociology', 'CRISPR', 'Climate change',
  'cs.LG', 'cs.AI', 'cs.CL', 'q-bio.NC', 'stat.ML', 'quant-ph', 'econ.TH',
];

const SOURCES = [
  { value: 'all', label: 'All sources' },
  { value: 'openalex', label: 'OpenAlex' },
  { value: 'arxiv', label: 'arXiv' },
  { value: 'semantic_scholar', label: 'Semantic Scholar' },
  { value: 'pubmed', label: 'PubMed' },
];

const NO_FILTERS: HarvestFilters = { yearFrom: null, yearTo: null, minCitations: 0, openAccess: false, author: '', subject: '', workType: '' };

const countFilters = (f: HarvestFilters) =>
  [f.yearFrom, f.yearTo, f.minCitations, f.openAccess, f.author?.trim(), f.subject?.trim(), f.workType].filter(Boolean).length;

/** Which sources will step aside for these filters, and why: said before the harvest, not after. */
const sourceCaveats = (f: HarvestFilters, source: string): string[] => {
  const out: string[] = [];
  const uses = (s: string) => source === 'all' || source === s;
  if (f.minCitations) {
    if (uses('arxiv')) out.push('arXiv');
    if (uses('pubmed')) out.push('PubMed');
  }
  const noCounts = out.length ? [`${out.join(' and ')} publish no citation counts and will be skipped.`] : [];
  const types: string[] = [];
  if (f.workType && f.workType !== 'preprint' && uses('arxiv') && !out.includes('arXiv')) types.push('arXiv holds only preprints and will be skipped.');
  if (f.workType === 'preprint' && uses('semantic_scholar')) types.push('Semantic Scholar cannot select preprints and will be skipped.');
  return [...noCounts, ...types];
};

const STAGE_COLOR: Record<string, string> = {
  CONNECT: '#B99AE8',
  RETRIEVE: '#E6C979',
  INGEST: '#F4DFA4',
  DEDUPLICATE: '#7E735F',
  CONCEPT: '#B99AE8',
  CITE: '#D89A42',
  COMPLETE: '#75CBA4',
  ERROR: '#D66C70',
};

const PIPELINE = [
  { key: 'CONNECT', label: 'Connect' },
  { key: 'RETRIEVE', label: 'Retrieve' },
  { key: 'INGEST', label: 'Ingest' },
  { key: 'CITE', label: 'Cite' },
  { key: 'COMPLETE', label: 'Complete' },
];

/* ─── The observatory sky: only real stream events are drawn ─────────── */

const SKY_W = 380;
const SKY_H = 170;

const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
};

interface Star { key: string; x: number; y: number; title: string; paper?: GraphNode; refs: number; duplicate: boolean }

function useSky(events: HarvestEvent[]): Star[] {
  return useMemo(() => {
    const stars: Star[] = [];
    let last: Star | null = null;
    events.forEach((evt, i) => {
      if (evt.stage === 'INGEST' || evt.stage === 'DEDUPLICATE') {
        const title = evt.payload?.paper?.name || evt.message;
        const h = hash(title + i);
        const star: Star = {
          key: `${i}-${h}`,
          x: 24 + (h % (SKY_W - 48)),
          y: 20 + ((h >>> 12) % (SKY_H - 40)),
          title,
          paper: evt.payload?.paper,
          refs: 0,
          duplicate: evt.stage === 'DEDUPLICATE',
        };
        stars.push(star);
        if (!star.duplicate) last = star;
      } else if (evt.stage === 'CITE' && last) {
        last.refs += Number(evt.payload?.references_linked) || 0;
      }
    });
    return stars;
  }, [events]);
}

function ObservatorySky({ events, streaming, onSelectNode }: { events: HarvestEvent[]; streaming: boolean; onSelectNode?: (n: GraphNode) => void }) {
  const stars = useSky(events);
  const failed = events.some(e => e.stage === 'ERROR');
  return (
    <figure className="relative" aria-label="Harvest sky: each star is a paper added by this harvest">
      <svg viewBox={`0 0 ${SKY_W} ${SKY_H}`} className="w-full h-auto block">
        <defs>
          <radialGradient id="sky-glow" cx="50%" cy="100%" r="80%">
            <stop offset="0%" stopColor={failed ? 'rgba(214,108,112,0.16)' : 'rgba(152,116,209,0.18)'} />
            <stop offset="100%" stopColor="rgba(8,6,13,0)" />
          </radialGradient>
          <radialGradient id="star-core">
            <stop offset="0%" stopColor="#FFF6DA" />
            <stop offset="45%" stopColor="#E6C979" />
            <stop offset="100%" stopColor="rgba(198,155,66,0)" />
          </radialGradient>
        </defs>
        <rect width={SKY_W} height={SKY_H} fill="url(#sky-glow)" />
        {/* the observatory's horizon and meridian */}
        <path d={`M0 ${SKY_H - 0.5} H${SKY_W}`} stroke="rgba(230,201,121,0.25)" />
        <path d={`M${SKY_W / 2} ${SKY_H} A ${SKY_W / 2} ${SKY_H} 0 0 1 ${SKY_W / 2} 0`} stroke="rgba(230,201,121,0.05)" fill="none" />
        <ellipse cx={SKY_W / 2} cy={SKY_H} rx={SKY_W / 2 - 6} ry={SKY_H - 8} stroke="rgba(230,201,121,0.07)" fill="none" />
        <ellipse cx={SKY_W / 2} cy={SKY_H} rx={SKY_W / 4} ry={SKY_H / 2} stroke="rgba(230,201,121,0.05)" fill="none" />

        {stars.map(s => s.duplicate ? (
          <circle key={s.key} cx={s.x} cy={s.y} r={3} fill="none" stroke="rgba(126,115,95,0.55)" strokeDasharray="1.5 2" className="star-birth">
            <title>Already in the library: {s.title}</title>
          </circle>
        ) : (
          <g
            key={s.key}
            className="star-birth"
            style={{ transformOrigin: `${s.x}px ${s.y}px`, cursor: s.paper && onSelectNode ? 'pointer' : 'default' }}
            onClick={() => s.paper && onSelectNode?.(s.paper)}
          >
            <title>{s.title}{s.refs ? ` · ${s.refs} references linked` : ''}</title>
            {/* one ray per linked reference */}
            {Array.from({ length: Math.min(s.refs, 24) }).map((_, k, arr) => {
              const a = (k / arr.length) * Math.PI * 2 + (hash(s.key) % 10) / 10;
              const len = 11 + ((hash(s.key + k) % 9));
              return (
                <g key={k}>
                  <line x1={s.x} y1={s.y} x2={s.x + Math.cos(a) * len} y2={s.y + Math.sin(a) * len} stroke="rgba(216,154,66,0.45)" strokeWidth={0.6} />
                  <circle cx={s.x + Math.cos(a) * len} cy={s.y + Math.sin(a) * len} r={0.9} fill="#D89A42" />
                </g>
              );
            })}
            <circle cx={s.x} cy={s.y} r={7} fill="url(#star-core)" opacity={0.85} />
            <circle cx={s.x} cy={s.y} r={1.8} fill="#FFF6DA" />
          </g>
        ))}
      </svg>
      {stars.length === 0 && (
        <figcaption className="absolute inset-0 flex items-center justify-center text-center px-8 editorial italic text-ink-faint text-sm">
          {streaming ? 'Watching the sky…' : 'Each paper a harvest adds will rise here as a star, with a ray for every reference it links.'}
        </figcaption>
      )}
    </figure>
  );
}

/* ─── The chamber ─────────────────────────────────────────────────────── */

interface Props {
  selectedNode?: GraphNode | null;
  onGraphUpdated?: () => void;
  onSelectNode?: (node: GraphNode) => void;
}

export default function HarvesterPanel({ selectedNode, onGraphUpdated, onSelectNode }: Props) {
  const [topic, setTopic] = useState('transformer attention mechanisms');
  const [domain, setDomain] = useState('Deep Learning');
  const [source, setSource] = useState('all');
  const [maxPapers, setMaxPapers] = useState(8);
  const [crawlCitations, setCrawlCitations] = useState(true);
  const [filters, setFilters] = useState<HarvestFilters>(NO_FILTERS);
  const [refineOpen, setRefineOpen] = useState(false);
  const [libraryFields, setLibraryFields] = useState<string[]>([]);

  // Background topics, editable and saved on the server
  const [bgTopics, setBgTopics] = useState<HarvestTopic[]>([]);
  const [bgSaved, setBgSaved] = useState<HarvestTopic[]>([]);
  const [newBgTopic, setNewBgTopic] = useState('');
  const [newBgField, setNewBgField] = useState('');
  const [bgMessage, setBgMessage] = useState<{ text: string; error?: boolean } | null>(null);

  const [isStreaming, setIsStreaming] = useState(false);
  const [events, setEvents] = useState<HarvestEvent[]>([]);
  const [status, setStatus] = useState<HarvesterStatus | null>(null);
  const [isCrawling, setIsCrawling] = useState(false);
  const [crawlResult, setCrawlResult] = useState<any>(null);
  const [continuousInterval, setContinuousInterval] = useState(60);
  const [actionError, setActionError] = useState<string | null>(null);

  // Single work: arXiv ID / DOI / URL / title, or a PDF
  const [identifier, setIdentifier] = useState('');
  const [isIngesting, setIsIngesting] = useState(false);
  const [ingestResult, setIngestResult] = useState<{ text: string; node?: GraphNode; error?: boolean } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const stopStreamRef = useRef<(() => void) | null>(null);
  const logEndRef = useRef<HTMLDivElement>(null);

  const fetchStatus = useCallback(async () => {
    try {
      const s = await api.getHarvesterStatus();
      setStatus(s);
    } catch {
      // Backend warming up; the status poll retries
    }
  }, []);

  useEffect(() => () => stopStreamRef.current?.(), []);

  useEffect(() => {
    api.getDomains()
      .then(res => setLibraryFields(res.domains.map(d => d.name).filter(Boolean)))
      .catch(() => { /* suggestions only */ });
    api.getHarvestTopics()
      .then(res => { setBgTopics(res.topics); setBgSaved(res.topics); })
      .catch(e => setBgMessage({ text: errorMessage(e), error: true }));
  }, []);

  const fieldOptions = useMemo(() => {
    const seen = new Set<string>();
    return [...libraryFields, ...SUGGESTED_FIELDS].filter(f => {
      const k = f.toLowerCase();
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }, [libraryFields]);

  const activeFilters = countFilters(filters);
  const caveats = sourceCaveats(filters, source);
  const setFilter = <K extends keyof HarvestFilters>(key: K, value: HarvestFilters[K]) => setFilters(prev => ({ ...prev, [key]: value }));
  const bgDirty = JSON.stringify(bgTopics) !== JSON.stringify(bgSaved);

  const addBgTopic = () => {
    const t = newBgTopic.trim();
    if (t.length < 2) return;
    setBgTopics(prev => [...prev, { topic: t, domain: newBgField.trim() || domain || 'General' }]);
    setNewBgTopic('');
    setBgMessage(null);
  };

  const saveBgTopics = async () => {
    try {
      const res = await api.setHarvestTopics(bgTopics);
      setBgTopics(res.topics);
      setBgSaved(res.topics);
      setBgMessage({ text: `Saved. The background harvest now cycles through ${res.topics.length} topics.` });
    } catch (e) {
      setBgMessage({ text: errorMessage(e), error: true });
    }
  };

  const resetBgTopics = async () => {
    if (!confirm('Replace your background topics with the built-in list?')) return;
    try {
      const res = await api.resetHarvestTopics();
      setBgTopics(res.topics);
      setBgSaved(res.topics);
      setBgMessage({ text: 'Restored the built-in topics.' });
    } catch (e) {
      setBgMessage({ text: errorMessage(e), error: true });
    }
  };

  useEffect(() => {
    fetchStatus();
    const interval = setInterval(fetchStatus, 5000);
    return () => clearInterval(interval);
  }, [fetchStatus]);

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [events]);

  const reached = useMemo(() => new Set<string>(events.map(e => e.stage)), [events]);
  const lastStage = events[events.length - 1]?.stage;
  const ingestedNow = events.filter(e => e.stage === 'INGEST').length;

  const startHarvest = () => {
    if (isStreaming) {
      stopStreamRef.current?.();
      stopStreamRef.current = null;
      setIsStreaming(false);
      return;
    }
    if (!topic.trim()) return;

    setEvents([]);
    setActionError(null);
    setIsStreaming(true);
    const stop = api.streamHarvest(
      { topic: topic.trim(), domain: domain.trim() || 'General', maxPapers, source, crawlCitations, filters },
      (evt) => {
        setEvents(prev => [...prev, evt]);
        if (evt.stage === 'COMPLETE' || evt.stage === 'ERROR') {
          setIsStreaming(false);
          fetchStatus();
          onGraphUpdated?.();
        }
      },
      (err) => {
        setIsStreaming(false);
        setActionError(err);
      }
    );
    stopStreamRef.current = stop;
  };

  const toggleContinuous = async () => {
    if (!status) return;
    setActionError(null);
    try {
      if (status.is_continuous_running) {
        await api.stopContinuousHarvester();
      } else {
        await api.startContinuousHarvester(Math.min(3600, Math.max(30, continuousInterval)));
      }
    } catch (e) {
      setActionError(errorMessage(e));
    }
    await fetchStatus();
  };

  const crawlSelectedNode = async () => {
    if (!selectedNode) return;
    setIsCrawling(true);
    setCrawlResult(null);
    try {
      const result = await api.crawlCitations(selectedNode.id, 1);
      setCrawlResult(result);
      fetchStatus();
      onGraphUpdated?.();
    } catch (e) {
      setCrawlResult({ error: errorMessage(e) });
    } finally {
      setIsCrawling(false);
    }
  };

  const ingestSingle = async () => {
    if (!identifier.trim() || isIngesting) return;
    setIsIngesting(true);
    setIngestResult(null);
    try {
      const res = await api.ingestPaper(identifier.trim(), 'auto', domain);
      setIngestResult({
        text: res.status === 'already_exists' ? `Already in the library: ${res.paper.name}` : `Added ${res.paper.name}${res.edges_created ? ` with ${res.edges_created} links` : ''}.`,
        node: res.paper
      });
      setIdentifier('');
      onGraphUpdated?.();
      fetchStatus();
    } catch (e) {
      setIngestResult({ text: errorMessage(e), error: true });
    } finally {
      setIsIngesting(false);
    }
  };

  const uploadPdf = async (file: File) => {
    setIsIngesting(true);
    setIngestResult(null);
    try {
      const res = await api.uploadPdf(file, domain);
      setIngestResult({
        text: `Added ${res.paper.name} from PDF (${res.edges_created} links, ${res.references_count} references found).`,
        node: res.paper
      });
      onGraphUpdated?.();
    } catch (e) {
      setIngestResult({ text: errorMessage(e), error: true });
    } finally {
      setIsIngesting(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const isContinuous = status?.is_continuous_running ?? false;

  const sectionTitle = (text: string) => <h3 className="chamber-eyebrow mb-3">{text}</h3>;

  return (
    <div className="flex flex-col h-full text-ink overflow-hidden surface-deep">
      {/* Header */}
      <header className="px-5 pt-5 pb-3 border-b border-temple-line">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="chamber-eyebrow">Chamber VII · Harvester</div>
            <h2 className="chamber-title mt-1 !text-xl">The Harvesting Observatory</h2>
          </div>
          {isContinuous && (
            <span className="telemetry flex items-center gap-1.5 text-epistemic-user whitespace-nowrap mt-1">
              <span className="w-1.5 h-1.5 rounded-full bg-epistemic-user animate-pulse" /> continuous
            </span>
          )}
        </div>
        <p className="editorial text-ink-soft text-[15px] mt-1 leading-snug">
          Draws papers in any field from OpenAlex, arXiv, Semantic Scholar and PubMed into the library, with their authors, concepts and citations.
        </p>
        {(actionError || status?.last_error) && (
          <p className="mt-2 text-xs text-epistemic-speculation" role="alert">{actionError || status?.last_error}</p>
        )}
      </header>

      <div className="flex-1 overflow-y-auto">
        {/* The sky, the pipeline and the counters */}
        <section className="px-5 pt-4 pb-3 border-b border-temple-line">
          <ObservatorySky events={events} streaming={isStreaming} onSelectNode={onSelectNode} />

          <ol className="flex items-center mt-3" aria-label="Harvest stages reported by the server">
            {PIPELINE.map((stage, i) => {
              const done = reached.has(stage.key);
              const active = isStreaming && lastStage === stage.key;
              const color = reached.has('ERROR') && active ? STAGE_COLOR.ERROR : STAGE_COLOR[stage.key];
              return (
                <li key={stage.key} className="flex items-center flex-1 last:flex-none">
                  <div className="flex flex-col items-center gap-1">
                    <span
                      className="block rounded-full transition-all duration-500"
                      style={{
                        width: active ? 9 : 6, height: active ? 9 : 6,
                        background: done ? color : 'transparent',
                        border: `1px solid ${done ? color : 'rgba(230,201,121,0.3)'}`,
                        boxShadow: active ? `0 0 10px ${color}` : 'none',
                      }}
                    />
                    <span className={`text-[9px] uppercase tracking-wider ${done ? 'text-ink-soft' : 'text-ink-faint/60'}`}>{stage.label}</span>
                  </div>
                  {i < PIPELINE.length - 1 && <span className="flex-1 h-px mx-1 mb-4" style={{ background: done ? 'rgba(230,201,121,0.45)' : 'rgba(230,201,121,0.1)' }} />}
                </li>
              );
            })}
          </ol>

          {status && (
            <dl className="grid grid-cols-3 mt-3 text-center">
              {[
                { label: 'papers added', value: status.total_harvested_count, color: 'text-gold-divine' },
                { label: 'citations linked', value: status.total_crawled_citations, color: 'text-knowledge-lavender' },
                { label: 'this harvest', value: ingestedNow, color: 'text-ink' },
              ].map(c => (
                <div key={c.label}>
                  <dd className={`font-display text-2xl ${c.color}`}>{c.value}</dd>
                  <dt className="text-[10px] uppercase tracking-wider text-ink-faint">{c.label}</dt>
                </div>
              ))}
            </dl>
          )}
        </section>

        {/* Topic harvest */}
        <section className="px-5 py-4 border-b border-temple-line space-y-4">
          {sectionTitle('Harvest a topic')}
          <div>
            <label htmlFor="hv-topic" className="field-label">Topic</label>
            <input
              id="hv-topic"
              className="field-rite w-full editorial !text-base"
              value={topic}
              onChange={e => setTopic(e.target.value)}
              placeholder="e.g. transformer attention mechanisms"
              onKeyDown={e => e.key === 'Enter' && !isStreaming && startHarvest()}
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="hv-domain" className="field-label">Field</label>
              <input
                id="hv-domain"
                list="hv-field-options"
                className="field-rite w-full"
                value={domain}
                onChange={e => setDomain(e.target.value)}
                placeholder="any field, e.g. Genetics"
                title="Any field of study. Papers are filed under it in the library."
              />
              <datalist id="hv-field-options">
                {fieldOptions.map(f => <option key={f} value={f} />)}
              </datalist>
            </div>
            <div>
              <label htmlFor="hv-source" className="field-label">Source</label>
              <select id="hv-source" className="field-rite w-full" value={source} onChange={e => setSource(e.target.value)}>
                {SOURCES.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4 items-end">
            <div>
              <label htmlFor="hv-max" className="field-label">Papers · <span className="text-gold-divine">{maxPapers}</span></label>
              <input id="hv-max" type="range" min={2} max={20} value={maxPapers} onChange={e => setMaxPapers(+e.target.value)} className="w-full accent-[#C69B42] cursor-pointer" />
            </div>
            <label className="flex items-center gap-2 text-sm text-ink-soft cursor-pointer pb-1">
              <input type="checkbox" checked={crawlCitations} onChange={e => setCrawlCitations(e.target.checked)} className="w-4 h-4 accent-[#C69B42]" />
              Also link their references
            </label>
          </div>
          {/* Refine: filters every source applies, or that are checked on what it returns */}
          <div className="rounded-2xl border border-temple-line">
            <button
              type="button"
              onClick={() => setRefineOpen(o => !o)}
              aria-expanded={refineOpen}
              aria-controls="hv-refine"
              className="w-full flex items-center justify-between px-4 py-2.5 text-left"
            >
              <span className="flex items-center gap-2 chamber-eyebrow !tracking-[0.3em]">
                <SlidersHorizontal className="w-3.5 h-3.5" /> Refine
                {activeFilters > 0 && <span className="telemetry !tracking-normal text-gold-divine normal-case">· {activeFilters} active</span>}
              </span>
              <ChevronDown className={`w-4 h-4 text-ink-faint transition-transform duration-300 ${refineOpen ? 'rotate-180' : ''}`} />
            </button>
            {refineOpen && (
              <div id="hv-refine" className="px-4 pb-4 space-y-4 animate-fade-in">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="hv-yfrom" className="field-label">From year</label>
                    <input id="hv-yfrom" type="number" min={1500} max={2100} placeholder="any" value={filters.yearFrom ?? ''}
                      onChange={e => setFilter('yearFrom', e.target.value ? +e.target.value : null)} className="field-rite w-full font-mono" />
                  </div>
                  <div>
                    <label htmlFor="hv-yto" className="field-label">To year</label>
                    <input id="hv-yto" type="number" min={1500} max={2100} placeholder="any" value={filters.yearTo ?? ''}
                      onChange={e => setFilter('yearTo', e.target.value ? +e.target.value : null)} className="field-rite w-full font-mono" />
                  </div>
                </div>
                <div>
                  <label htmlFor="hv-author" className="field-label">Author</label>
                  <input id="hv-author" value={filters.author} placeholder="e.g. Karl Friston" onChange={e => setFilter('author', e.target.value)} className="field-rite w-full" />
                </div>
                <div>
                  <label htmlFor="hv-subject" className="field-label">Subject</label>
                  <input id="hv-subject" list="hv-subject-options" value={filters.subject} placeholder="e.g. Neuroscience, CRISPR, q-bio.NC"
                    onChange={e => setFilter('subject', e.target.value)} className="field-rite w-full" />
                  <datalist id="hv-subject-options">{SUBJECT_HINTS.map(s => <option key={s} value={s} />)}</datalist>
                  <p className="text-[11px] text-ink-faint mt-1 leading-snug">
                    Matched to OpenAlex's fields and topics, Semantic Scholar's fields of study, PubMed's MeSH headings, or an arXiv category such as cs.LG.
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-4 items-end">
                  <div>
                    <label htmlFor="hv-cites" className="field-label">Cited at least</label>
                    <input id="hv-cites" type="number" min={0} step={10} placeholder="0" value={filters.minCitations || ''}
                      onChange={e => setFilter('minCitations', Math.max(0, +e.target.value || 0))} className="field-rite w-full font-mono" />
                  </div>
                  <div>
                    <label htmlFor="hv-type" className="field-label">Kind of work</label>
                    <select id="hv-type" value={filters.workType} onChange={e => setFilter('workType', e.target.value as HarvestFilters['workType'])} className="field-rite w-full">
                      <option value="">Any</option>
                      <option value="article">Articles</option>
                      <option value="review">Reviews</option>
                      <option value="preprint">Preprints</option>
                    </select>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <label className="flex items-center gap-2 text-sm text-ink-soft cursor-pointer">
                    <input type="checkbox" checked={!!filters.openAccess} onChange={e => setFilter('openAccess', e.target.checked)} className="w-4 h-4 accent-[#C69B42]" />
                    Open access only
                  </label>
                  {activeFilters > 0 && (
                    <button type="button" onClick={() => setFilters(NO_FILTERS)} className="btn-rite btn-rite--quiet btn-rite--sm">Clear filters</button>
                  )}
                </div>
                {caveats.map(c => <p key={c} className="text-xs text-epistemic-hypothesis leading-snug">{c}</p>)}
              </div>
            )}
          </div>

          <div className="flex justify-center pt-1">
            <button
              onClick={startHarvest}
              disabled={!isStreaming && !topic.trim()}
              className={`btn-rite ${isStreaming ? 'btn-rite--danger' : 'btn-rite--gold'}`}
            >
              {isStreaming ? <><Square className="w-3 h-3" /> Stop following harvest</> : <><Play className="w-3 h-3" /> Begin the harvest</>}
            </button>
          </div>

          {events.length > 0 && (
            <div className="telemetry max-h-48 overflow-y-auto space-y-1 pt-2 border-t border-temple-line" aria-live="polite">
              {events.map((evt, i) => (
                <div key={i} className="flex gap-2 leading-relaxed">
                  <span className="text-ink-faint/70 flex-shrink-0">{new Date(evt.timestamp).toLocaleTimeString()}</span>
                  <span className="flex-shrink-0 w-[4.5rem]" style={{ color: STAGE_COLOR[evt.stage] }}>{evt.stage.toLowerCase()}</span>
                  <span className="text-ink-soft min-w-0">
                    {evt.stage === 'INGEST' && evt.payload?.paper && onSelectNode ? (
                      <button onClick={() => onSelectNode(evt.payload!.paper)} className="text-left hover:text-gold-divine hover:underline">{evt.message}</button>
                    ) : evt.message}
                  </span>
                </div>
              ))}
              <div ref={logEndRef} />
            </div>
          )}
        </section>

        {/* Single work */}
        <section className="px-5 py-4 border-b border-temple-line space-y-3">
          {sectionTitle('Add one paper')}
          <div className="flex items-end gap-3">
            <input
              aria-label="DOI, arXiv ID, PubMed ID, URL or exact title"
              className="field-rite flex-1"
              value={identifier}
              onChange={e => setIdentifier(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && ingestSingle()}
              placeholder="DOI, arXiv ID, PMID: 12345, URL or title"
            />
            <button onClick={ingestSingle} disabled={isIngesting || !identifier.trim()} className="btn-rite btn-rite--sm">
              {isIngesting ? 'Adding…' : 'Add'}
            </button>
          </div>
          <div className="flex items-center gap-2 text-xs text-ink-faint">
            <button onClick={() => fileInputRef.current?.click()} disabled={isIngesting} className="btn-rite btn-rite--quiet btn-rite--sm">
              <Upload className="w-3 h-3" /> Upload a PDF
            </button>
            <span>into the field chosen above</span>
            <input ref={fileInputRef} type="file" accept="application/pdf,.pdf" className="hidden" onChange={e => { const f = e.target.files?.[0]; if (f) uploadPdf(f); }} />
          </div>
          {ingestResult && (
            <p className={`text-sm editorial ${ingestResult.error ? 'text-epistemic-speculation' : 'text-gold-divine'}`} role="status">
              {ingestResult.text}
              {ingestResult.node && onSelectNode && (
                <button onClick={() => ingestResult.node && onSelectNode(ingestResult.node)} className="ml-2 underline hover:text-gold-light">Open</button>
              )}
            </p>
          )}
        </section>

        {/* Continuous */}
        <section className="px-5 py-4 border-b border-temple-line space-y-3">
          {sectionTitle('Continuous background harvest')}
          <p className="editorial text-[15px] text-ink-soft leading-snug">
            Harvests one of these topics per interval, in turn. Add any subject from any field to grow the library while you work.
          </p>
          <ul className="max-h-56 overflow-y-auto space-y-1 pr-1" aria-label="Background topics">
            {bgTopics.map((t, i) => (
              <li key={`${t.topic}-${i}`} className="group flex items-center justify-between gap-2 py-1 border-b border-temple-line/60">
                <span className="min-w-0">
                  <span className="editorial text-[15px] text-ink leading-tight">{t.topic}</span>
                  <span className="telemetry text-knowledge-lavender ml-2">{t.domain}</span>
                </span>
                <button
                  onClick={() => { setBgTopics(prev => prev.filter((_, j) => j !== i)); setBgMessage(null); }}
                  aria-label={`Remove ${t.topic}`}
                  title="Remove"
                  disabled={bgTopics.length <= 1}
                  className="btn-seal btn-seal--sm opacity-60 group-hover:opacity-100 flex-shrink-0"
                >
                  <X className="w-3 h-3" />
                </button>
              </li>
            ))}
          </ul>
          <div className="flex items-end gap-2">
            <input
              aria-label="New background topic"
              value={newBgTopic}
              onChange={e => setNewBgTopic(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && addBgTopic()}
              placeholder="a topic, e.g. coral reef ecology"
              className="field-rite !w-auto flex-1 min-w-0"
            />
            <input
              aria-label="Field of the new topic"
              list="hv-field-options"
              value={newBgField}
              onChange={e => setNewBgField(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && addBgTopic()}
              placeholder="field"
              className="field-rite !w-28 flex-shrink-0"
            />
            <button onClick={addBgTopic} disabled={newBgTopic.trim().length < 2} aria-label="Add topic" title="Add topic" className="btn-seal btn-seal--sm flex-shrink-0">
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex items-center justify-between gap-2">
            <button onClick={resetBgTopics} className="btn-rite btn-rite--quiet btn-rite--sm">Restore built-in list</button>
            <button onClick={saveBgTopics} disabled={!bgDirty} className="btn-rite btn-rite--gold btn-rite--sm">
              {bgDirty ? 'Save topics' : 'Saved'}
            </button>
          </div>
          {bgMessage && <p className={`text-sm editorial ${bgMessage.error ? 'text-epistemic-speculation' : 'text-gold-divine'}`} role="status">{bgMessage.text}</p>}
          <div className="flex items-end justify-between gap-4">
            <div className="w-28">
              <label htmlFor="hv-interval" className="field-label">Interval (s)</label>
              <input id="hv-interval" type="number" min={30} max={600} value={continuousInterval} onChange={e => setContinuousInterval(+e.target.value)} className="field-rite w-full font-mono" />
            </div>
            <button onClick={toggleContinuous} disabled={!status} className={`btn-rite ${isContinuous ? 'btn-rite--danger' : 'btn-rite--violet'}`}>
              {isContinuous ? 'Stop continuous harvest' : 'Start continuous harvest'}
            </button>
          </div>
        </section>

        {/* Citation expansion */}
        <section className="px-5 py-4">
          {sectionTitle('Expand the citations of the selection')}
          {selectedNode ? (
            <div className="space-y-3">
              <div className="inscription">
                <div className="editorial text-lg text-ink leading-tight">{selectedNode.name}</div>
                <div className="telemetry text-ink-faint">{selectedNode.type} · {selectedNode.domain}</div>
              </div>
              <button onClick={crawlSelectedNode} disabled={isCrawling} className="btn-rite btn-rite--sm">
                <Network className="w-3 h-3" />
                {isCrawling ? 'Fetching citations…' : 'Link up to 6 references and 6 citing works'}
              </button>
              {crawlResult && !crawlResult.error && (
                <p className="editorial text-gold-divine">
                  Linked {crawlResult.references_linked} references and {crawlResult.citing_works_linked} citing works · {crawlResult.new_nodes_added} new papers.
                </p>
              )}
              {crawlResult?.error && <p className="text-sm text-epistemic-speculation">{crawlResult.error}</p>}
            </div>
          ) : (
            <p className="editorial italic text-ink-faint">Select a paper in the cosmos to draw in its references and the works that cite it.</p>
          )}
          <GoldDivider glyph="𓇳" className="mt-6 font-glyph" />
        </section>
      </div>
    </div>
  );
}
