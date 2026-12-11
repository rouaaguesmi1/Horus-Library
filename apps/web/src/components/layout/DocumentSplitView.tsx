import React, { useState, useEffect } from 'react';
import { FileText, Sparkles, BookOpen, Download, Compass, ExternalLink, ArrowRight, Bookmark } from 'lucide-react';
import { GraphNode, GraphEdge } from '../../lib/types';
import { KnowledgeGraphViewer } from '../graph/KnowledgeGraphViewer';
import { IntelligencePanel } from '../inspector/IntelligencePanel';
import { api } from '../../lib/api';

interface DocumentSplitViewProps {
  graphData: any;
  selectedNode: GraphNode | null;
  selectedEdge: GraphEdge | null;
  onSelectNode: (node: GraphNode) => void;
  onSelectEdge: (edge: GraphEdge) => void;
  onCloseInspector: () => void;
  onTriggerAgent: (query: string) => void;
  onCreateNote: (node: GraphNode) => void;
}

export const DocumentSplitView: React.FC<DocumentSplitViewProps> = ({
  graphData,
  selectedNode,
  selectedEdge,
  onSelectNode,
  onSelectEdge,
  onCloseInspector,
  onTriggerAgent,
  onCreateNote
}) => {
  const [selectedText, setSelectedText] = useState<string>('');
  const [paperDetails, setPaperDetails] = useState<any>(null);

  // Default seminal paper
  const defaultPaper = {
    title: "Attention Is All You Need",
    authors: ["Ashish Vaswani", "Noam Shazeer", "Niki Parmar", "Jakob Uszkoreit", "Llion Jones", "Aidan N. Gomez", "Lukasz Kaiser", "Illia Polosukhin"],
    year: 2017,
    venue: "NeurIPS 2017",
    arxiv_id: "1706.03762",
    domain: "Deep Learning",
    description: "The dominant sequence transduction models are based on complex recurrent or convolutional neural networks that include an encoder and a decoder. The best performing models also connect the encoder and decoder through an attention mechanism. We propose a new simple network architecture, the Transformer, based solely on attention mechanisms, dispensing with recurrence and convolutions entirely. Experiments on two machine translation tasks show these models to be superior in quality while being more parallelizable and requiring significantly less time to train.",
    sections: {
      abstract: "The dominant sequence transduction models are based on complex recurrent or convolutional neural networks that include an encoder and a decoder. The best performing models also connect the encoder and decoder through an attention mechanism. We propose a new simple network architecture, the Transformer, based solely on attention mechanisms, dispensing with recurrence and convolutions entirely. Experiments on two machine translation tasks show these models to be superior in quality while being more parallelizable and requiring significantly less time to train.",
      architecture: "The Transformer follows this overall architecture using stacked self-attention and point-wise, fully connected layers for both the encoder and decoder... An attention function can be described as mapping a query and a set of key-value pairs to an output, where the query, keys, values, and output are all vectors. The output is computed as a weighted sum of the values, where the weight assigned to each value is computed by a compatibility function of the query with the corresponding key.",
      formulation: "Attention(Q, K, V) = softmax(Q K^T / sqrt(d_k)) V"
    }
  };

  // Sync active paper when selectedNode changes
  useEffect(() => {
    if (selectedNode) {
      const meta = selectedNode.metadata || {};
      const authors = Array.isArray(meta.authors) 
        ? meta.authors 
        : (typeof meta.authors === 'string' ? meta.authors.split(',').map((a: string) => a.trim()) : ["Scholars"]);

      setPaperDetails({
        title: selectedNode.name,
        authors: authors,
        year: selectedNode.temporal_anchor || 2024,
        venue: meta.venue || `${selectedNode.domain} Treatise`,
        arxiv_id: meta.arxiv_id || (meta.doi ? meta.doi.replace('https://doi.org/', '') : 'Scholarly Record'),
        url: meta.url || (meta.doi ? meta.doi : null),
        domain: selectedNode.domain,
        description: selectedNode.description,
        sections: {
          abstract: selectedNode.description,
          architecture: `Core thesis in ${selectedNode.domain}: Formulates principles linking ${selectedNode.subfields?.join(', ') || selectedNode.domain}. This milestone directly anchors the conceptual lineage.`,
          formulation: `Epistemic Status: ${selectedNode.epistemic_status} · Certainty: ${Math.round(selectedNode.confidence * 100)}%`
        }
      });
    }
  }, [selectedNode]);

  const activePaper = paperDetails || defaultPaper;

  const handleMouseUp = () => {
    const sel = window.getSelection()?.toString().trim();
    if (sel && sel.length > 2) {
      setSelectedText(sel);
    }
  };

  // Download Treatise as Markdown / Text file
  const handleDownloadTreatise = () => {
    const content = `# ${activePaper.title}\n\n` +
      `**Authors:** ${activePaper.authors.join(', ')}\n` +
      `**Year:** ${activePaper.year}\n` +
      `**Domain:** ${activePaper.domain}\n` +
      `**Citation / ID:** ${activePaper.arxiv_id}\n\n` +
      `## Abstract / Inscription\n${activePaper.description}\n\n` +
      `## Architectural Analysis\n${activePaper.sections?.architecture || ''}\n\n` +
      `## Formal Formulation\n${activePaper.sections?.formulation || ''}\n\n` +
      `---\n*Exported from Horus Scientific Intelligence Platform*\n`;

    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${activePaper.title.replace(/[^a-zA-Z0-9]/g, '_').slice(0, 40)}.md`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="w-full h-full flex overflow-hidden select-none"
      style={{ background: '#0a0806', color: '#E8D5A3' }}
    >
      {/* ── Left Pane: Paper Document Reader ── */}
      <div
        className="w-1/3 h-full flex flex-col select-text"
        style={{
          background: '#0d0a14',
          borderRight: '1px solid rgba(212,175,55,0.2)',
        }}
      >
        {/* Pane Header */}
        <div
          className="p-3 flex items-center justify-between"
          style={{
            background: '#100a1c',
            borderBottom: '1px solid rgba(212,175,55,0.2)',
          }}
        >
          <div className="flex items-center space-x-2">
            <FileText className="w-4 h-4 text-[#D4AF37]" />
            <span
              className="text-xs font-bold uppercase tracking-widest text-[#D4AF37] font-display"
            >
              Treatise Codex Reader
            </span>
          </div>
          
          <div className="flex items-center space-x-2">
            <button
              onClick={handleDownloadTreatise}
              title="Download Paper Treatise as Markdown"
              className="p-1 px-2 rounded flex items-center space-x-1 text-[10px] font-mono tracking-wider transition-all"
              style={{
                background: 'rgba(212,175,55,0.12)',
                border: '1px solid rgba(212,175,55,0.4)',
                color: '#F0C040',
              }}
            >
              <Download className="w-3 h-3" />
              <span>Export</span>
            </button>

            {activePaper.url && (
              <a
                href={activePaper.url}
                target="_blank"
                rel="noreferrer"
                title="Open primary external paper source"
                className="p-1 rounded text-[#9d8060] hover:text-[#D4AF37]"
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        </div>

        {/* Paper Content */}
        <div onMouseUp={handleMouseUp} className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Title block */}
          <div>
            <h2 className="text-base font-bold leading-snug font-display text-[#F5E6C8]">
              {activePaper.title}
            </h2>
            <div className="text-xs mt-1 text-[#9d8060] font-serif">
              {activePaper.authors.slice(0, 4).join(', ')} et al. ({activePaper.year})
            </div>
            <div
              className="text-[11px] font-mono mt-0.5 uppercase tracking-widest text-[#c084fc]"
            >
              {activePaper.venue}
            </div>
          </div>

          {/* Quick Actions Bar */}
          <div className="flex items-center space-x-2 pt-1 border-t border-[rgba(212,175,55,0.15)]">
            <button
              onClick={() => onCreateNote(selectedNode || (graphData.nodes[0] as GraphNode))}
              className="flex-1 py-1.5 px-2 rounded-lg bg-[rgba(212,175,55,0.1)] hover:bg-[rgba(212,175,55,0.2)] border border-[rgba(212,175,55,0.35)] text-[#D4AF37] text-xs font-semibold flex items-center justify-center space-x-1 transition-all"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Inscribe in Notes</span>
            </button>
            <button
              onClick={() => onTriggerAgent(`Investigate scholarly origins and critiques of: ${activePaper.title}`)}
              className="flex-1 py-1.5 px-2 rounded-lg bg-[rgba(124,58,237,0.15)] hover:bg-[rgba(124,58,237,0.25)] border border-[rgba(124,58,237,0.35)] text-[#c084fc] text-xs font-semibold flex items-center justify-center space-x-1 transition-all"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>JARVIS Analysis</span>
            </button>
          </div>

          {/* Abstract / Inscription */}
          <div
            className="p-3.5 rounded-lg space-y-1.5 bg-[rgba(212,175,55,0.05)] border border-[rgba(212,175,55,0.2)] shadow-sm"
          >
            <div
              className="text-[10px] font-mono uppercase font-bold tracking-widest text-[#D4AF37]"
            >
              ⊕ Treatise Inscription / Abstract
            </div>
            <p className="text-xs leading-relaxed text-[#DCC580] font-serif">
              {activePaper.sections?.abstract || activePaper.description}
            </p>
          </div>

          {/* Architecture Section */}
          <div className="space-y-1.5">
            <div
              className="text-xs font-bold uppercase tracking-widest text-[#E8D5A3]"
            >
              Theoretical Architecture & Mechanics
            </div>
            <p className="text-xs leading-relaxed text-[#9d8060] font-serif">
              {activePaper.sections?.architecture}
            </p>
          </div>

          {/* Math Formulation */}
          <div
            className="p-3 rounded-lg space-y-2 bg-[#0a0806] border border-[rgba(212,175,55,0.25)] shadow-[0_0_12px_rgba(212,175,55,0.06)]"
          >
            <div
              className="text-[10px] font-mono uppercase font-bold tracking-widest text-[#D4AF37]"
            >
              𓇳 Formal Mechanics & Metrics
            </div>
            <code
              className="text-xs font-mono block p-2 rounded bg-[rgba(212,175,55,0.06)] border border-[rgba(212,175,55,0.15)] text-[#F0C040]"
            >
              {activePaper.sections?.formulation}
            </code>
          </div>
        </div>

        {/* Context Action Bar — shown when text is selected */}
        {selectedText && (
          <div
            className="p-3 space-y-2 border-t border-[rgba(212,175,55,0.25)] bg-[#100a1c] animate-fade-in"
          >
            <div
              className="text-[11px] font-mono truncate text-[#C9A84C]"
            >
              ◈ Selected Inscription: &ldquo;{selectedText}&rdquo;
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                onClick={() => onTriggerAgent(`Investigate concept in literature: ${selectedText}`)}
                className="py-1 px-2 rounded-lg flex items-center justify-center space-x-1 text-[11px] bg-[rgba(212,175,55,0.1)] hover:bg-[rgba(212,175,55,0.2)] border border-[rgba(212,175,55,0.4)] text-[#D4AF37] font-semibold transition-all"
              >
                <Sparkles className="w-3 h-3" />
                <span>Deep Synthesis</span>
              </button>
              <button
                onClick={() => onTriggerAgent(`Find mathematical foundations of: ${selectedText}`)}
                className="py-1 px-2 rounded-lg flex items-center justify-center space-x-1 text-[11px] bg-[#160b2c] hover:bg-[#1e0f3a] border border-[rgba(212,175,55,0.2)] text-[#DCC580] font-semibold transition-all"
              >
                <Compass className="w-3 h-3 text-[#D4AF37]" />
                <span>Math Lineage</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ── Center Pane: Interactive Knowledge Graph ── */}
      <div
        className="flex-1 h-full relative border-r border-[rgba(212,175,55,0.2)]"
      >
        <KnowledgeGraphViewer
          graphData={graphData}
          selectedNodeId={selectedNode?.id || null}
          onSelectNode={onSelectNode}
          onSelectEdge={onSelectEdge}
        />
      </div>

      {/* ── Right Pane: Intelligence Panel ── */}
      <IntelligencePanel
        node={selectedNode}
        selectedEdge={selectedEdge}
        onClose={onCloseInspector}
        onNavigateToNode={(nodeId) => {
          const target = graphData.nodes.find((n: GraphNode) => n.id === nodeId);
          if (target) onSelectNode(target);
        }}
        onCreateNoteForNode={onCreateNote}
      />
    </div>
  );
};
