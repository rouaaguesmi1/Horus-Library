import React, { useState, useEffect, useMemo } from 'react';
import { Sparkles, Feather, Download, Compass, ExternalLink } from 'lucide-react';
import { GraphNode, GraphEdge, GraphData } from '../../lib/types';
import { KnowledgeGraphViewer } from '../graph/KnowledgeGraphViewer';
import { IntelligencePanel } from '../inspector/IntelligencePanel';
import { EpistemicBadge, GoldDivider, TempleEmpty } from '../brand/primitives';
import { api } from '../../lib/api';

interface DocumentSplitViewProps {
  graphData: GraphData;
  selectedNode: GraphNode | null;
  selectedEdge: GraphEdge | null;
  onSelectNode: (node: GraphNode) => void;
  onSelectEdge: (edge: GraphEdge) => void;
  onCloseInspector: () => void;
  onTriggerAgent: (query: string) => void;
  onCreateNote: (node: GraphNode) => void;
  onNavigateToNode?: (nodeId: string) => void;
  onGraphChanged?: () => void;
}

const pretty = (relation: string) => relation.replace(/_/g, ' ').toLowerCase();

const sourceLink = (meta: Record<string, any>): string | null => {
  if (meta.url) return meta.url;
  if (meta.doi) return String(meta.doi).startsWith('http') ? meta.doi : `https://doi.org/${meta.doi}`;
  if (meta.arxiv_id) return `https://arxiv.org/abs/${meta.arxiv_id}`;
  return null;
};

export const DocumentSplitView: React.FC<DocumentSplitViewProps> = ({
  graphData,
  selectedNode,
  selectedEdge,
  onSelectNode,
  onSelectEdge,
  onCloseInspector,
  onTriggerAgent,
  onCreateNote,
  onNavigateToNode,
  onGraphChanged
}) => {
  const [selectedText, setSelectedText] = useState<string>('');
  const [relations, setRelations] = useState<{ nodes: GraphNode[]; edges: GraphEdge[] } | null>(null);

  // Without a selection, open the transformer paper if it is in the library, otherwise the most central paper
  const fallbackNode = useMemo(() => {
    const papers = graphData.nodes.filter(n => n.type === 'Paper');
    return papers.find(n => n.name.toLowerCase() === 'attention is all you need')
      || [...papers].sort((a, b) => (b.pagerank || 0) - (a.pagerank || 0))[0]
      || null;
  }, [graphData.nodes]);

  const doc = selectedNode || fallbackNode;

  useEffect(() => {
    setSelectedText('');
    if (!doc) {
      setRelations(null);
      return;
    }
    let cancelled = false;
    setRelations(null);
    api.getNeighborhood(doc.id, 1)
      .then(res => { if (!cancelled) setRelations(res); })
      .catch(console.error);
    return () => { cancelled = true; };
  }, [doc?.id]);

  const meta = doc?.metadata || {};
  const authors: string[] = Array.isArray(meta.authors)
    ? meta.authors
    : typeof meta.authors === 'string' && meta.authors
      ? meta.authors.split(',').map((a: string) => a.trim())
      : [];
  const link = doc ? sourceLink(meta) : null;

  const linked = useMemo(() => {
    if (!doc || !relations) return [];
    const byId = new Map(relations.nodes.map(n => [n.id, n]));
    return relations.edges
      .filter(e => e.source === doc.id || e.target === doc.id)
      .map(e => {
        const outgoing = e.source === doc.id;
        const other = byId.get(outgoing ? e.target : e.source);
        return other ? { edge: e, other, outgoing } : null;
      })
      .filter((x): x is { edge: GraphEdge; other: GraphNode; outgoing: boolean } => x !== null && x.other.type !== 'Note')
      .sort((a, b) => b.edge.confidence - a.edge.confidence);
  }, [doc, relations]);

  const handleMouseUp = () => {
    const sel = window.getSelection()?.toString().trim();
    if (sel && sel.length > 2) setSelectedText(sel.slice(0, 200));
  };

  const handleExport = () => {
    if (!doc) return;
    const lines = [
      `# ${doc.name}`,
      '',
      authors.length ? `**Authors:** ${authors.join(', ')}` : null,
      doc.temporal_anchor ? `**Year:** ${doc.temporal_anchor}` : null,
      `**Type:** ${doc.type} · **Domain:** ${doc.domain}`,
      meta.venue ? `**Venue:** ${meta.venue}` : null,
      meta.doi ? `**DOI:** ${meta.doi}` : null,
      meta.arxiv_id ? `**arXiv:** ${meta.arxiv_id}` : null,
      link ? `**Source:** ${link}` : null,
      '',
      '## Abstract / description',
      doc.description,
      '',
      linked.length ? '## Relationships in the Horus graph' : null,
      ...linked.map(({ edge, other, outgoing }) =>
        `- ${outgoing ? `${pretty(edge.relation)} → ` : `← ${pretty(edge.relation)} `}[[${other.name}]] (${edge.epistemic_status}, ${Math.round(edge.confidence * 100)}%)`
      ),
      '',
      '---',
      '*Exported from Horus Library*'
    ].filter((l): l is string => l !== null);

    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${doc.name.replace(/[^a-zA-Z0-9]+/g, '_').slice(0, 60)}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const navigate = (nodeId: string) => {
    if (onNavigateToNode) return onNavigateToNode(nodeId);
    const target = graphData.nodes.find(n => n.id === nodeId) || relations?.nodes.find(n => n.id === nodeId);
    if (target) onSelectNode(target);
  };

  return (
    <div className="w-full h-full flex overflow-hidden text-ink relative">
      {/* ── The reading room ── */}
      <section className="w-full md:w-[42%] xl:w-[36%] max-w-[640px] h-full flex flex-col select-text surface-deep border-r border-temple-line flex-shrink-0" aria-label="Reading room">
        <header className="px-6 md:px-8 pt-5 pb-3 flex items-center justify-between gap-3">
          <div className="chamber-eyebrow">Chamber VI · Reader</div>
          {doc && (
            <div className="flex items-center gap-2">
              <button onClick={handleExport} title="Download as Markdown" className="btn-rite btn-rite--quiet btn-rite--sm">
                <Download className="w-3 h-3" /> Export
              </button>
              {link && (
                <a href={link} target="_blank" rel="noreferrer" title="Open the original source" aria-label="Open the original source" className="btn-seal btn-seal--sm">
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          )}
        </header>

        {!doc ? (
          <TempleEmpty glyph="𓏛" title="The reading desk is empty">
            Select a paper or concept in the cosmos to read it here.
          </TempleEmpty>
        ) : (
          <div onMouseUp={handleMouseUp} className="flex-1 overflow-y-auto px-6 md:px-8 pb-10">
            <article className="max-w-[38rem] mx-auto">
              <div className="flex items-center flex-wrap gap-2 mt-2">
                <span className="telemetry uppercase tracking-[0.16em] text-gold-ancient">{doc.type}</span>
                <EpistemicBadge status={doc.epistemic_status} />
                {!selectedNode && <span className="telemetry text-ink-faint">an example · select a node to change it</span>}
              </div>
              <h1 className="editorial text-[2rem] md:text-[2.35rem] leading-[1.12] text-gold-light mt-3">{doc.name}</h1>
              {(authors.length > 0 || doc.temporal_anchor) && (
                <p className="editorial italic text-lg text-ink-soft mt-2">
                  {authors.slice(0, 4).join(', ')}{authors.length > 4 ? ' et al.' : ''}
                  {doc.temporal_anchor ? <span className="not-italic text-ink-faint">{authors.length ? ' · ' : ''}{doc.temporal_anchor}</span> : null}
                </p>
              )}
              <p className="telemetry uppercase tracking-[0.14em] text-knowledge-lavender mt-1">
                {[meta.venue, doc.domain].filter(Boolean).join(' · ')}
              </p>

              <div className="flex flex-wrap gap-2 mt-5">
                <button onClick={() => onCreateNote(doc)} className="btn-rite btn-rite--sm">
                  <Feather className="w-3 h-3" /> Write a note
                </button>
                <button onClick={() => onTriggerAgent(`Investigate intellectual origins and critiques of ${doc.name}`)} className="btn-rite btn-rite--violet btn-rite--sm">
                  <Sparkles className="w-3 h-3" /> Ask Thoth about it
                </button>
              </div>

              <GoldDivider className="my-7" />

              <h2 className="chamber-eyebrow mb-3">{doc.type === 'Paper' ? 'Abstract' : 'Description'}</h2>
              <p className="editorial text-[18px] leading-[1.7] text-ink/90 whitespace-pre-wrap first-letter:font-display first-letter:text-[2.6em] first-letter:leading-[0.9] first-letter:float-left first-letter:mr-2 first-letter:mt-1 first-letter:text-gold-divine">
                {doc.description}
              </p>

              {doc.subfields?.length > 0 && (
                <p className="mt-5 text-sm text-ink-faint">
                  {doc.subfields.map((sf, i) => <span key={sf}>{i > 0 && <span className="mx-2 text-gold-bronze">·</span>}<span className="text-ink-soft">{sf}</span></span>)}
                </p>
              )}

              {(meta.doi || meta.arxiv_id || meta.citation_count || meta.equations?.length) && (
                <dl className="mt-6 telemetry grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
                  {meta.doi && <><dt className="text-ink-faint">DOI</dt><dd className="text-gold-divine break-all">{meta.doi}</dd></>}
                  {meta.arxiv_id && <><dt className="text-ink-faint">arXiv</dt><dd className="text-gold-divine">{meta.arxiv_id}</dd></>}
                  {meta.citation_count ? <><dt className="text-ink-faint">Cited by</dt><dd className="text-gold-divine">{meta.citation_count}</dd></> : null}
                </dl>
              )}
              {Array.isArray(meta.equations) && meta.equations.length > 0 && (
                <div className="mt-5 space-y-2">
                  <h2 className="chamber-eyebrow">Equations extracted from the PDF</h2>
                  {meta.equations.slice(0, 5).map((eq: string, i: number) => (
                    <code key={i} className="block font-mono text-[13px] text-gold-light pl-4 border-l border-gold-bronze/50">{eq}</code>
                  ))}
                </div>
              )}

              <GoldDivider glyph="𓂀" className="my-7 font-glyph" />

              <h2 className="chamber-eyebrow mb-3">In the cosmos</h2>
              {!relations ? (
                <p className="telemetry text-ink-faint">Reading its relationships…</p>
              ) : linked.length === 0 ? (
                <p className="editorial italic text-ink-faint">No relationships recorded yet.</p>
              ) : (
                <ul className="space-y-2">
                  {linked.slice(0, 30).map(({ edge, other, outgoing }) => (
                    <li key={edge.id} className="inscription">
                      <button onClick={() => navigate(other.id)} className="w-full text-left group flex items-baseline justify-between gap-3">
                        <span className="min-w-0">
                          <span className="telemetry text-knowledge-lavender mr-2">{outgoing ? `${pretty(edge.relation)} →` : `← ${pretty(edge.relation)}`}</span>
                          <span className="editorial text-[16px] text-ink-soft group-hover:text-gold-divine">{other.name}</span>
                        </span>
                        <EpistemicBadge status={edge.epistemic_status} className="flex-shrink-0" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </article>
          </div>
        )}

        {selectedText && (
          <div className="px-6 py-3 space-y-2 border-t border-temple-lineStrong surface-deep animate-fade-in">
            <p className="editorial italic text-sm text-ink-soft truncate">&ldquo;{selectedText}&rdquo;</p>
            <div className="flex flex-wrap gap-2">
              <button onClick={() => onTriggerAgent(selectedText)} className="btn-rite btn-rite--violet btn-rite--sm">
                <Sparkles className="w-3 h-3" /> Ask Thoth
              </button>
              <button onClick={() => onTriggerAgent(`Mathematical foundations of ${selectedText}`)} className="btn-rite btn-rite--sm">
                <Compass className="w-3 h-3" /> Mathematical lineage
              </button>
            </div>
          </div>
        )}
      </section>

      {/* ── The cosmos beside it ── */}
      <div className="hidden md:block flex-1 h-full relative min-w-0">
        <KnowledgeGraphViewer
          graphData={graphData}
          selectedNodeId={selectedNode?.id || null}
          onSelectNode={onSelectNode}
          onSelectEdge={onSelectEdge}
          onRefresh={onGraphChanged}
        />
      </div>

      {/* ── Inspector ── */}
      <div className={`inspector-dock ${!selectedNode && !selectedEdge ? 'inspector-dock--empty' : ''}`}>
        <IntelligencePanel
          node={selectedNode}
          selectedEdge={selectedEdge}
          graphNodes={graphData.nodes}
          onClose={onCloseInspector}
          onNavigateToNode={navigate}
          onCreateNoteForNode={onCreateNote}
          onInvestigate={onTriggerAgent}
          onGraphChanged={onGraphChanged}
        />
      </div>
    </div>
  );
};
