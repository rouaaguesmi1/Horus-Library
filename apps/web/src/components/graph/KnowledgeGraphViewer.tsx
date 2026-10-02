import React, { useEffect, useRef, useState, useMemo } from 'react';
import cytoscape, { Core, EventObject } from 'cytoscape';
import {
  ZoomIn,
  ZoomOut,
  Maximize2,
  RefreshCw,
  Filter,
  Layers,
  Sparkles,
  Sliders,
  CheckCircle2
} from 'lucide-react';
import { GraphData, GraphNode, GraphEdge, EpistemicStatus } from '../../lib/types';

interface KnowledgeGraphViewerProps {
  graphData: GraphData;
  selectedNodeId: string | null;
  onSelectNode: (node: GraphNode) => void;
  onSelectEdge?: (edge: GraphEdge) => void;
}

export const KnowledgeGraphViewer: React.FC<KnowledgeGraphViewerProps> = ({
  graphData,
  selectedNodeId,
  onSelectNode,
  onSelectEdge
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const cyRef = useRef<Core | null>(null);

  const [domainFilter, setDomainFilter] = useState<string>('ALL');
  const [epistemicFilter, setEpistemicFilter] = useState<string>('ALL');
  const [minConfidence, setMinConfidence] = useState<number>(0.0);
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Extract unique domains
  const availableDomains = useMemo(() => {
    const set = new Set<string>();
    graphData.nodes.forEach(n => {
      if (n.domain) set.add(n.domain);
    });
    return Array.from(set).sort();
  }, [graphData.nodes]);

  // Filter elements
  const filteredData = useMemo(() => {
    const nodes = graphData.nodes.filter(n => {
      if (domainFilter !== 'ALL' && n.domain.toLowerCase() !== domainFilter.toLowerCase()) return false;
      if (epistemicFilter !== 'ALL' && n.epistemic_status !== epistemicFilter) return false;
      if (n.confidence < minConfidence) return false;
      if (searchQuery.trim() && !n.name.toLowerCase().includes(searchQuery.toLowerCase())) return false;
      return true;
    });

    const nodeIds = new Set(nodes.map(n => n.id));
    const edges = graphData.edges.filter(e => {
      if (!nodeIds.has(e.source) || !nodeIds.has(e.target)) return false;
      if (e.confidence < minConfidence) return false;
      return true;
    });

    return { nodes, edges };
  }, [graphData, domainFilter, epistemicFilter, minConfidence, searchQuery]);

  // Initialize and update Cytoscape
  useEffect(() => {
    if (!containerRef.current) return;

    const elements = [
      ...filteredData.nodes.map(node => {
        // Egyptian palette node colors
        let borderColor = '#a855f7'; // INFERRED — purple
        let bgColor = '#160b2c';
        let shape = 'ellipse';

        if (node.epistemic_status === 'VERIFIED') {
          borderColor = '#D4AF37'; // gold
          bgColor = '#1a0f00';
        } else if (node.epistemic_status === 'HYPOTHESIS') {
          borderColor = '#f59e0b'; // amber
          bgColor = '#1c0f00';
        } else if (node.epistemic_status === 'SPECULATION') {
          borderColor = '#dc2626'; // red
          bgColor = '#1a0306';
        } else if (node.epistemic_status === 'USER_DEFINED') {
          borderColor = '#C9A84C'; // muted gold
          bgColor = '#130a24';
        }

        if (node.type === 'Paper' || node.type === 'Book') shape = 'round-rectangle';
        if (node.type === 'Algorithm' || node.type === 'Model') shape = 'diamond';
        if (node.type === 'Field' || node.type === 'Subfield') shape = 'hexagon';

        return {
          data: {
            id: node.id,
            label: node.name,
            domain: node.domain,
            epistemic: node.epistemic_status,
            raw: node
          },
          style: {
            'background-color': bgColor,
            'border-color': borderColor,
            'border-width': 2,
            'shape': shape,
            'label': node.name,
            'color': '#E8D5A3',
            'font-size': '11px',
            'text-valign': 'bottom',
            'text-margin-y': 5,
            'width': 34,
            'height': 34,
            'text-outline-color': '#0a0806',
            'text-outline-width': 2
          }
        };
      }),
      ...filteredData.edges.map(edge => {
        const isHypothesis = edge.epistemic_status === 'HYPOTHESIS' || edge.epistemic_status === 'SPECULATION';
        return {
          data: {
            id: edge.id,
            source: edge.source,
            target: edge.target,
            label: edge.relation,
            raw: edge
          },
          style: {
            'width': 1.5,
            'line-color': isHypothesis ? '#92400e' : '#2d1a00',
            'target-arrow-color': isHypothesis ? '#92400e' : '#4a2e00',
            'target-arrow-shape': 'triangle',
            'curve-style': 'bezier',
            'line-style': isHypothesis ? 'dashed' : 'solid',
            'arrow-scale': 0.8,
            'opacity': 0.7
          }
        };
      })
    ];

    if (!cyRef.current) {
      const cy = cytoscape({
        container: containerRef.current,
        elements,
        style: [
          {
            selector: 'node:selected',
            style: {
              'border-width': 4,
              'border-color': '#D4AF37',
              'underlay-color': '#D4AF37',
              'underlay-padding': 5,
              'underlay-opacity': 0.3
            }
          }
        ],
        layout: {
          name: 'cose',
          animate: true,
          padding: 40,
          nodeRepulsion: () => 6000,
          idealEdgeLength: () => 100
        }
      });

      cy.on('tap', 'node', (evt: EventObject) => {
        const rawNode = evt.target.data('raw');
        if (rawNode) onSelectNode(rawNode);
      });

      cy.on('tap', 'edge', (evt: EventObject) => {
        const rawEdge = evt.target.data('raw');
        if (rawEdge && onSelectEdge) onSelectEdge(rawEdge);
      });

      cyRef.current = cy;
    } else {
      cyRef.current.json({ elements });
      cyRef.current.layout({
        name: 'cose',
        animate: false,
        padding: 40
      }).run();
    }
  }, [filteredData, onSelectNode, onSelectEdge]);

  // Sync selected node highlight
  useEffect(() => {
    if (!cyRef.current) return;
    cyRef.current.nodes().unselect();
    if (selectedNodeId) {
      const nodeElem = cyRef.current.getElementById(selectedNodeId);
      if (nodeElem) {
        nodeElem.select();
        cyRef.current.animate({
          center: { eles: nodeElem },
          zoom: 1.2,
          duration: 350
        });
      }
    }
  }, [selectedNodeId]);

  const handleZoomIn = () => cyRef.current?.zoom(cyRef.current.zoom() * 1.25);
  const handleZoomOut = () => cyRef.current?.zoom(cyRef.current.zoom() * 0.8);
  const handleFit = () => cyRef.current?.fit(undefined, 40);
  const handleResetLayout = () => {
    cyRef.current?.layout({
      name: 'cose',
      animate: true,
      nodeRepulsion: () => 6500,
      idealEdgeLength: () => 100
    }).run();
  };

  return (
    <div className="relative w-full h-full flex flex-col select-none" style={{ background: '#0a0806' }}>

      {/* ── Top Filter & Query Bar ─────────────────────────────────── */}
      <div
        className="h-12 backdrop-blur px-4 flex items-center justify-between z-10"
        style={{
          background: '#0d0a14',
          borderBottom: '1px solid rgba(212,175,55,0.15)'
        }}
      >
        <div className="flex items-center space-x-3 text-xs">

          {/* Search input */}
          <input
            type="text"
            placeholder="Filter graph nodes…"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-48 rounded px-2.5 py-1 text-xs placeholder-[#7a6040] focus:outline-none transition-colors duration-200"
            style={{
              background: '#130a24',
              border: '1px solid rgba(212,175,55,0.2)',
              color: '#E8D5A3',
            }}
            onFocus={e => (e.target.style.borderColor = 'rgba(212,175,55,0.6)')}
            onBlur={e => (e.target.style.borderColor = 'rgba(212,175,55,0.2)')}
          />

          {/* Domain filter */}
          <div
            className="flex items-center space-x-1.5 px-2 py-1 rounded"
            style={{
              background: '#130a24',
              border: '1px solid rgba(212,175,55,0.2)'
            }}
          >
            <Filter className="w-3.5 h-3.5" style={{ color: '#D4AF37' }} />
            <select
              value={domainFilter}
              onChange={(e) => setDomainFilter(e.target.value)}
              className="bg-transparent focus:outline-none text-xs"
              style={{ color: domainFilter !== 'ALL' ? '#D4AF37' : '#9d8060' }}
            >
              <option value="ALL" style={{ background: '#130a24', color: '#9d8060' }}>All Domains</option>
              {availableDomains.map(d => (
                <option key={d} value={d} style={{ background: '#130a24', color: '#E8D5A3' }}>{d}</option>
              ))}
            </select>
          </div>

          {/* Epistemic filter */}
          <div
            className="flex items-center space-x-1.5 px-2 py-1 rounded"
            style={{
              background: '#130a24',
              border: '1px solid rgba(212,175,55,0.2)'
            }}
          >
            <Layers className="w-3.5 h-3.5" style={{ color: '#a855f7' }} />
            <select
              value={epistemicFilter}
              onChange={(e) => setEpistemicFilter(e.target.value)}
              className="bg-transparent focus:outline-none text-xs"
              style={{ color: epistemicFilter !== 'ALL' ? '#D4AF37' : '#9d8060' }}
            >
              <option value="ALL"       style={{ background: '#130a24', color: '#9d8060' }}>All Statuses</option>
              <option value="VERIFIED"  style={{ background: '#130a24', color: '#E8D5A3' }}>Verified Only</option>
              <option value="INFERRED"  style={{ background: '#130a24', color: '#E8D5A3' }}>Inferred Only</option>
              <option value="HYPOTHESIS"style={{ background: '#130a24', color: '#E8D5A3' }}>Hypotheses Only</option>
            </select>
          </div>

          {/* Confidence slider */}
          <div
            className="hidden xl:flex items-center space-x-2 px-2.5 py-1 rounded"
            style={{
              background: '#130a24',
              border: '1px solid rgba(212,175,55,0.2)'
            }}
          >
            <span className="font-mono text-[11px]" style={{ color: '#9d8060' }}>
              Min Conf: <span style={{ color: '#D4AF37' }}>{minConfidence.toFixed(2)}</span>
            </span>
            <input
              type="range"
              min="0.0"
              max="0.95"
              step="0.05"
              value={minConfidence}
              onChange={(e) => setMinConfidence(parseFloat(e.target.value))}
              className="w-20 cursor-pointer"
              style={{ accentColor: '#D4AF37' }}
            />
          </div>
        </div>

        {/* ── Legend ─────────────────────────────────────────────── */}
        <div className="hidden md:flex items-center space-x-4 text-[11px] font-mono tracking-wide uppercase">
          <span className="flex items-center space-x-1.5" style={{ color: '#D4AF37' }}>
            <span className="w-2 h-2 rounded-full" style={{ background: '#D4AF37', boxShadow: '0 0 6px rgba(212,175,55,0.6)' }} />
            <span>Verified</span>
          </span>
          <span className="flex items-center space-x-1.5" style={{ color: '#a855f7' }}>
            <span className="w-2 h-2 rounded-full" style={{ background: '#a855f7', boxShadow: '0 0 6px rgba(168,85,247,0.5)' }} />
            <span>Inferred</span>
          </span>
          <span className="flex items-center space-x-1.5" style={{ color: '#f59e0b' }}>
            <span className="w-2 h-2 rounded-full" style={{ background: '#f59e0b', boxShadow: '0 0 6px rgba(245,158,11,0.5)' }} />
            <span>Hypothesis</span>
          </span>
        </div>
      </div>

      {/* ── Main Canvas ────────────────────────────────────────────── */}
      <div className="relative flex-1 w-full h-full egypt-grid overflow-hidden">
        <div ref={containerRef} className="w-full h-full" />

        {/* ── Floating Zoom / Layout Controls ───────────────────── */}
        <div
          className="absolute bottom-5 right-5 flex flex-col space-y-1 p-1.5 rounded-lg shadow-xl backdrop-blur z-20"
          style={{
            background: 'rgba(13,10,20,0.95)',
            border: '1px solid rgba(212,175,55,0.15)'
          }}
        >
          {[
            { icon: ZoomIn,    handler: handleZoomIn,      title: 'Zoom In' },
            { icon: ZoomOut,   handler: handleZoomOut,     title: 'Zoom Out' },
            { icon: Maximize2, handler: handleFit,         title: 'Fit to Screen' },
            { icon: RefreshCw, handler: handleResetLayout, title: 'Re-run Force Layout' }
          ].map(({ icon: Icon, handler, title }) => (
            <button
              key={title}
              onClick={handler}
              title={title}
              className="p-1.5 rounded transition-all duration-200 group"
              style={{ color: '#9d8060' }}
              onMouseEnter={e => {
                (e.currentTarget as HTMLButtonElement).style.color = '#D4AF37';
                (e.currentTarget as HTMLButtonElement).style.background = 'rgba(212,175,55,0.08)';
              }}
              onMouseLeave={e => {
                (e.currentTarget as HTMLButtonElement).style.color = '#9d8060';
                (e.currentTarget as HTMLButtonElement).style.background = 'transparent';
              }}
            >
              <Icon className="w-4 h-4" />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
