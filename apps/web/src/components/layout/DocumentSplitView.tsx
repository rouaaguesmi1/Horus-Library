import React, { useState } from 'react';
import { FileText, Sparkles, BookOpen, Search, Compass, ExternalLink } from 'lucide-react';
import { GraphNode, GraphEdge } from '../../lib/types';
import { KnowledgeGraphViewer } from '../graph/KnowledgeGraphViewer';
import { IntelligencePanel } from '../inspector/IntelligencePanel';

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
  const [activePaper, setActivePaper] = useState<any>({
    title: "Attention Is All You Need",
    authors: ["Ashish Vaswani", "Noam Shazeer", "Niki Parmar", "Jakob Uszkoreit", "Llion Jones", "Aidan N. Gomez", "Lukasz Kaiser", "Illia Polosukhin"],
    year: 2017,
    venue: "NeurIPS 2017",
    arxiv_id: "1706.03762",
    sections: {
      abstract: "The dominant sequence transduction models are based on complex recurrent or convolutional neural networks that include an encoder and a decoder. The best performing models also connect the encoder and decoder through an attention mechanism. We propose a new simple network architecture, the Transformer, based solely on attention mechanisms, dispensing with recurrence and convolutions entirely. Experiments on two machine translation tasks show these models to be superior in quality while being more parallelizable and requiring significantly less time to train.",
      architecture: "The Transformer follows this overall architecture using stacked self-attention and point-wise, fully connected layers for both the encoder and decoder... An attention function can be described as mapping a query and a set of key-value pairs to an output, where the query, keys, values, and output are all vectors. The output is computed as a weighted sum of the values, where the weight assigned to each value is computed by a compatibility function of the query with the corresponding key.",
      scaled_dot_product: "We compute the attention function on a set of queries simultaneously, packed together into a matrix Q. The keys and values are also packed into matrices K and V. We compute the matrix of outputs as: Attention(Q, K, V) = softmax(Q K^T / sqrt(d_k)) V."
    }
  });

  const handleMouseUp = () => {
    const sel = window.getSelection()?.toString().trim();
    if (sel && sel.length > 2) {
      setSelectedText(sel);
    }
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
          borderRight: '1px solid rgba(212,175,55,0.15)',
        }}
      >
        {/* Pane Header */}
        <div
          className="p-3 flex items-center justify-between"
          style={{
            background: '#100a1c',
            borderBottom: '1px solid rgba(212,175,55,0.15)',
          }}
        >
          <div className="flex items-center space-x-2">
            <FileText className="w-4 h-4" style={{ color: '#D4AF37' }} />
            <span
              className="text-xs font-bold uppercase tracking-widest"
              style={{ color: '#D4AF37', letterSpacing: '0.14em' }}
            >
              ✦ Document Reader
            </span>
          </div>
          <span
            className="text-[10px] font-mono px-2 py-0.5 rounded"
            style={{
              color: '#C9A84C',
              background: 'rgba(212,175,55,0.08)',
              border: '1px solid rgba(212,175,55,0.3)',
            }}
          >
            {activePaper.arxiv_id}
          </span>
        </div>

        {/* Paper Content */}
        <div onMouseUp={handleMouseUp} className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Title block */}
          <div>
            <h2 className="text-base font-bold leading-snug" style={{ color: '#F5E6C8' }}>
              {activePaper.title}
            </h2>
            <div className="text-xs mt-1" style={{ color: '#7a6040' }}>
              {activePaper.authors.slice(0, 4).join(', ')} et al. ({activePaper.year})
            </div>
            <div
              className="text-[11px] font-mono mt-0.5 uppercase tracking-widest"
              style={{ color: '#a78bfa', letterSpacing: '0.1em' }}
            >
              {activePaper.venue}
            </div>
          </div>

          {/* Abstract */}
          <div
            className="p-3 rounded-lg space-y-1.5"
            style={{
              background: 'rgba(212,175,55,0.04)',
              border: '1px solid rgba(212,175,55,0.15)',
            }}
          >
            <div
              className="text-[10px] font-mono uppercase font-semibold tracking-widest"
              style={{ color: '#D4AF37', letterSpacing: '0.14em' }}
            >
              ⊕ Abstract
            </div>
            <p className="text-xs leading-relaxed" style={{ color: '#DCC580' }}>
              {activePaper.sections.abstract}
            </p>
          </div>

          {/* Architecture Section */}
          <div className="space-y-1.5">
            <div
              className="text-xs font-semibold uppercase tracking-widest"
              style={{ color: '#E8D5A3', letterSpacing: '0.1em' }}
            >
              Model Architecture &amp; Self-Attention
            </div>
            <p className="text-xs leading-relaxed" style={{ color: '#9d8060' }}>
              {activePaper.sections.architecture}
            </p>
          </div>

          {/* Math Formulation */}
          <div
            className="p-3 rounded space-y-2"
            style={{
              background: '#0a0806',
              border: '1px solid rgba(212,175,55,0.25)',
              boxShadow: '0 0 12px rgba(212,175,55,0.06)',
            }}
          >
            <div
              className="text-[10px] font-mono uppercase font-semibold tracking-widest"
              style={{ color: '#D4AF37', letterSpacing: '0.14em' }}
            >
              𓇳 Mathematical Formulation
            </div>
            <code
              className="text-xs font-mono block p-2 rounded"
              style={{
                color: '#F0C040',
                background: 'rgba(212,175,55,0.06)',
                border: '1px solid rgba(212,175,55,0.15)',
              }}
            >
              Attention(Q, K, V) = softmax(Q K^T / sqrt(d_k)) V
            </code>
            <p className="text-xs leading-relaxed" style={{ color: '#7a6040' }}>
              {activePaper.sections.scaled_dot_product}
            </p>
          </div>
        </div>

        {/* Context Action Bar — shown when text is selected */}
        {selectedText && (
          <div
            className="p-3 space-y-2"
            style={{
              borderTop: '1px solid rgba(212,175,55,0.2)',
              background: '#100a1c',
            }}
          >
            <div
              className="text-[11px] font-mono truncate"
              style={{ color: '#C9A84C' }}
            >
              ◈ Selected: &ldquo;{selectedText}&rdquo;
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                onClick={() => onTriggerAgent(`Investigate concept in literature: ${selectedText}`)}
                className="py-1 px-2 rounded flex items-center justify-center space-x-1 text-[11px] transition-all duration-200"
                style={{
                  background: 'rgba(212,175,55,0.08)',
                  border: '1px solid rgba(212,175,55,0.3)',
                  color: '#D4AF37',
                }}
                onMouseEnter={e => {
                  (e.currentTarget as HTMLElement).style.background = 'rgba(212,175,55,0.16)';
                  (e.currentTarget as HTMLElement).style.boxShadow = '0 0 8px rgba(212,175,55,0.2)';
                }}
                onMouseLeave={e => {
                  (e.currentTarget as HTMLElement).style.background = 'rgba(212,175,55,0.08)';
                  (e.currentTarget as HTMLElement).style.boxShadow = 'none';
                }}
              >
                <Sparkles className="w-3 h-3" />
                <span>Investigate Concept</span>
              </button>
              <button
                onClick={() => onTriggerAgent(`Find mathematical foundations of ${selectedText}`)}
                className="py-1 px-2 rounded flex items-center justify-center space-x-1 text-[11px] transition-all duration-200"
                style={{
                  background: 'rgba(212,175,55,0.04)',
                  border: '1px solid rgba(212,175,55,0.18)',
                  color: '#9d8060',
                }}
                onMouseEnter={e => {
                  (e.currentTarget as HTMLElement).style.background = 'rgba(212,175,55,0.1)';
                  (e.currentTarget as HTMLElement).style.color = '#DCC580';
                  (e.currentTarget as HTMLElement).style.borderColor = 'rgba(212,175,55,0.35)';
                }}
                onMouseLeave={e => {
                  (e.currentTarget as HTMLElement).style.background = 'rgba(212,175,55,0.04)';
                  (e.currentTarget as HTMLElement).style.color = '#9d8060';
                  (e.currentTarget as HTMLElement).style.borderColor = 'rgba(212,175,55,0.18)';
                }}
              >
                <Compass className="w-3 h-3" />
                <span>Find Math Roots</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ── Center Pane: Interactive Knowledge Graph ── */}
      <div
        className="flex-1 h-full relative"
        style={{ borderRight: '1px solid rgba(212,175,55,0.12)' }}
      >
        {/* Pane Header */}
        <div
          className="absolute top-0 left-0 right-0 z-10 px-4 h-9 flex items-center"
          style={{
            background: 'rgba(13,10,20,0.85)',
            borderBottom: '1px solid rgba(212,175,55,0.12)',
            backdropFilter: 'blur(4px)',
          }}
        >
          <span
            className="text-[10px] font-mono uppercase tracking-widest font-bold"
            style={{ color: '#D4AF37', letterSpacing: '0.14em' }}
          >
            𓆙 Knowledge Graph
          </span>
        </div>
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
