import React, { useEffect, useRef, useState, useMemo, useCallback } from 'react';
import ForceGraph2D from 'react-force-graph-2d';
import {
  ZoomIn,
  ZoomOut,
  Maximize2,
  RefreshCw,
  Filter,
  Layers,
  Sparkles,
  Eye,
  Activity
} from 'lucide-react';
import { GraphData, GraphNode, GraphEdge } from '../../lib/types';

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
  const fgRef = useRef<any>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [dimensions, setDimensions] = useState({ width: 800, height: 600 });

  const [domainFilter, setDomainFilter] = useState<string>('ALL');
  const [epistemicFilter, setEpistemicFilter] = useState<string>('ALL');
  const [minConfidence, setMinConfidence] = useState<number>(0.0);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [hoverNode, setHoverNode] = useState<any>(null);

  // Resize observer to keep canvas full size dynamically
  useEffect(() => {
    if (!containerRef.current) return;
    const updateSize = () => {
      if (containerRef.current) {
        setDimensions({
          width: containerRef.current.clientWidth || 800,
          height: containerRef.current.clientHeight || 600
        });
      }
    };
    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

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

    // Format for 2D Force Graph (clone to prevent mutate errors)
    return {
      nodes: nodes.map(n => ({ ...n })),
      links: edges.map(e => ({
        ...e,
        source: e.source,
        target: e.target
      }))
    };
  }, [graphData, domainFilter, epistemicFilter, minConfidence, searchQuery]);

  // Zoom to selected node smoothly
  useEffect(() => {
    if (selectedNodeId && fgRef.current) {
      const node = filteredData.nodes.find(n => n.id === selectedNodeId);
      if (node && (node as any).x !== undefined && (node as any).y !== undefined) {
        fgRef.current.centerAt((node as any).x, (node as any).y, 800);
        fgRef.current.zoom(2.2, 800);
      }
    }
  }, [selectedNodeId, filteredData]);

  // Canvas Node rendering: Ancient Egyptian aesthetic with glowing halos & hieroglyphic ornaments
  const paintNode = useCallback((node: any, ctx: CanvasRenderingContext2D, globalScale: number) => {
    const isSelected = node.id === selectedNodeId;
    const isHovered = hoverNode && hoverNode.id === node.id;
    const radius = isSelected ? 8 : (isHovered ? 7 : 5.5);

    // Color definitions
    let borderColor = '#a855f7'; // Royal Purple
    let fillColor = '#160b2c';
    let glowColor = 'rgba(168,85,247,0.3)';

    if (node.epistemic_status === 'VERIFIED') {
      borderColor = '#D4AF37'; // Sacred Pharaoh Gold
      fillColor = '#2b1b00';
      glowColor = 'rgba(212,175,55,0.4)';
    } else if (node.epistemic_status === 'HYPOTHESIS') {
      borderColor = '#F0C040'; // Sun Gold
      fillColor = '#3d2600';
      glowColor = 'rgba(240,192,64,0.35)';
    } else if (node.epistemic_status === 'SPECULATION') {
      borderColor = '#b91c1c'; // Ruby Ochre
      fillColor = '#2b0707';
      glowColor = 'rgba(185,28,28,0.35)';
    } else if (node.epistemic_status === 'USER_DEFINED') {
      borderColor = '#C9A84C';
      fillColor = '#1f1300';
      glowColor = 'rgba(201,168,76,0.3)';
    }

    if (isSelected) {
      borderColor = '#FFF5B8';
      glowColor = 'rgba(240,192,64,0.7)';
    }

    // Draw Ambient Aura Glow
    ctx.beginPath();
    ctx.arc(node.x, node.y, radius + (isSelected ? 6 : (isHovered ? 4 : 2)), 0, 2 * Math.PI, false);
    ctx.fillStyle = glowColor;
    ctx.fill();

    // Draw Main Node Circle
    ctx.beginPath();
    ctx.arc(node.x, node.y, radius, 0, 2 * Math.PI, false);
    ctx.fillStyle = fillColor;
    ctx.fill();
    ctx.lineWidth = isSelected ? 2.5 : 1.5;
    ctx.strokeStyle = borderColor;
    ctx.stroke();

    // Node Type specific glyph inside
    if (radius >= 5 && globalScale > 0.8) {
      ctx.font = `${Math.max(4, radius - 2)}px Cinzel, serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = borderColor;
      const glyph = node.type === 'Paper' ? '𓇳' : (node.type === 'Author' ? '𓂀' : '✦');
      ctx.fillText(glyph, node.x, node.y);
    }

    // Label Rendering (only render if scale is decent or selected/hovered)
    if (globalScale > 0.65 || isSelected || isHovered) {
      const label = node.name;
      const fontSize = isSelected ? 12 / globalScale : (isHovered ? 11 / globalScale : 9 / globalScale);
      ctx.font = `${fontSize}px Cinzel, Inter, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';

      // Background pill for label legibility
      const textWidth = ctx.measureText(label).width;
      const bckgDimensions = [textWidth + 6, fontSize + 3];
      ctx.fillStyle = 'rgba(10, 8, 6, 0.85)';
      ctx.fillRect(
        node.x - bckgDimensions[0] / 2,
        node.y + radius + 3,
        bckgDimensions[0],
        bckgDimensions[1]
      );

      ctx.strokeStyle = 'rgba(212,175,55,0.3)';
      ctx.lineWidth = 0.5;
      ctx.strokeRect(
        node.x - bckgDimensions[0] / 2,
        node.y + radius + 3,
        bckgDimensions[0],
        bckgDimensions[1]
      );

      ctx.fillStyle = isSelected ? '#F0C040' : (isHovered ? '#FFFFFF' : '#E8D5A3');
      ctx.fillText(label, node.x, node.y + radius + 4);
    }
  }, [selectedNodeId, hoverNode]);

  // Controls Handlers
  const handleZoomIn = () => {
    if (fgRef.current) fgRef.current.zoom(fgRef.current.zoom() * 1.3, 400);
  };
  const handleZoomOut = () => {
    if (fgRef.current) fgRef.current.zoom(fgRef.current.zoom() * 0.7, 400);
  };
  const handleFit = () => {
    if (fgRef.current) fgRef.current.zoomToFit(600, 50);
  };
  const handleReheat = () => {
    if (fgRef.current) {
      fgRef.current.d3ReheatSimulation();
      fgRef.current.zoomToFit(600, 50);
    }
  };

  return (
    <div ref={containerRef} className="relative w-full h-full flex flex-col bg-[#0a0806] select-none overflow-hidden">
      {/* Top Filter & Query Bar */}
      <div className="h-12 bg-[#0d0a14]/90 backdrop-blur border-b border-[rgba(212,175,55,0.2)] px-4 flex items-center justify-between z-10 shadow-[0_4px_20px_rgba(0,0,0,0.5)]">
        <div className="flex items-center space-x-3 text-xs">
          <input
            type="text"
            placeholder="Search celestial graph..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-48 bg-[#160b2c] border border-[rgba(212,175,55,0.25)] rounded-md px-3 py-1.5 text-[#E8D5A3] placeholder-[#7a6040] focus:border-[#D4AF37] focus:ring-1 focus:ring-[#D4AF37]/30 transition-all text-xs"
          />

          <div className="flex items-center space-x-1.5 bg-[#160b2c] px-2.5 py-1.5 rounded-md border border-[rgba(212,175,55,0.2)]">
            <Filter className="w-3.5 h-3.5 text-[#D4AF37]" />
            <select
              value={domainFilter}
              onChange={(e) => setDomainFilter(e.target.value)}
              className="bg-transparent text-[#E8D5A3] focus:outline-none text-xs cursor-pointer"
            >
              <option value="ALL" className="bg-[#10071e]">All Domains</option>
              {availableDomains.map(d => (
                <option key={d} value={d} className="bg-[#10071e]">{d}</option>
              ))}
            </select>
          </div>

          <div className="flex items-center space-x-1.5 bg-[#160b2c] px-2.5 py-1.5 rounded-md border border-[rgba(212,175,55,0.2)]">
            <Layers className="w-3.5 h-3.5 text-[#a855f7]" />
            <select
              value={epistemicFilter}
              onChange={(e) => setEpistemicFilter(e.target.value)}
              className="bg-transparent text-[#E8D5A3] focus:outline-none text-xs cursor-pointer"
            >
              <option value="ALL" className="bg-[#10071e]">All Statuses</option>
              <option value="VERIFIED" className="bg-[#10071e]">Verified Truths</option>
              <option value="INFERRED" className="bg-[#10071e]">Inferred Links</option>
              <option value="HYPOTHESIS" className="bg-[#10071e]">Hypotheses</option>
            </select>
          </div>

          <div className="hidden xl:flex items-center space-x-2 bg-[#160b2c] px-3 py-1.5 rounded-md border border-[rgba(212,175,55,0.2)]">
            <span className="text-[#9d8060] font-mono text-[11px]">Certainty: {minConfidence.toFixed(2)}</span>
            <input
              type="range"
              min="0.0"
              max="0.95"
              step="0.05"
              value={minConfidence}
              onChange={(e) => setMinConfidence(parseFloat(e.target.value))}
              className="w-20 accent-[#D4AF37] cursor-pointer"
            />
          </div>
        </div>

        {/* Legend / Status indicator */}
        <div className="hidden md:flex items-center space-x-3 text-[11px] font-mono">
          <span className="flex items-center space-x-1 text-[#D4AF37]">
            <span className="w-2 h-2 rounded-full bg-[#D4AF37] shadow-[0_0_6px_#D4AF37]"></span>
            <span>Verified (Gold)</span>
          </span>
          <span className="flex items-center space-x-1 text-[#c084fc]">
            <span className="w-2 h-2 rounded-full bg-[#c084fc] shadow-[0_0_6px_#c084fc]"></span>
            <span>Inferred (Purple)</span>
          </span>
          <span className="flex items-center space-x-1 text-[#fbbf24]">
            <span className="w-2 h-2 rounded-full bg-[#fbbf24] shadow-[0_0_6px_#fbbf24]"></span>
            <span>Hypothesis (Amber)</span>
          </span>
        </div>
      </div>

      {/* 2D Canvas Force Graph */}
      <div className="flex-1 w-full h-full relative egypt-grid">
        <ForceGraph2D
          ref={fgRef}
          width={dimensions.width}
          height={dimensions.height}
          graphData={filteredData}
          backgroundColor="rgba(10, 8, 6, 0.95)"
          nodeCanvasObject={paintNode}
          nodePointerAreaPaint={(node: any, color, ctx) => {
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.arc(node.x, node.y, 9, 0, 2 * Math.PI, false);
            ctx.fill();
          }}
          onNodeClick={(node: any) => onSelectNode(node)}
          onNodeHover={(node: any) => setHoverNode(node)}
          onLinkClick={(link: any) => onSelectEdge && onSelectEdge(link)}
          linkColor={(link: any) =>
            link.epistemic_status === 'HYPOTHESIS'
              ? 'rgba(240, 192, 64, 0.45)'
              : 'rgba(212, 175, 55, 0.25)'
          }
          linkWidth={1.5}
          linkDirectionalArrowLength={3.5}
          linkDirectionalArrowRelPos={1}
          linkDirectionalArrowColor={() => '#D4AF37'}
          linkLineDash={(link: any) => (link.epistemic_status === 'HYPOTHESIS' ? [3, 2] : null)}
          linkDirectionalParticles={1}
          linkDirectionalParticleSpeed={0.005}
          linkDirectionalParticleWidth={2}
          linkDirectionalParticleColor={() => '#F0C040'}
          d3AlphaDecay={0.03}
          d3VelocityDecay={0.3}
          cooldownTicks={120}
        />

        {/* Floating Zoom / Layout Controls */}
        <div className="absolute bottom-5 right-5 flex flex-col space-y-1.5 bg-[#0d0a14]/90 p-1.5 rounded-lg border border-[rgba(212,175,55,0.3)] shadow-[0_0_20px_rgba(0,0,0,0.8)] backdrop-blur z-20">
          <button
            onClick={handleZoomIn}
            title="Zoom In"
            className="p-1.5 rounded hover:bg-[#1e0f3a] text-[#9d8060] hover:text-[#D4AF37] transition-all"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            onClick={handleZoomOut}
            title="Zoom Out"
            className="p-1.5 rounded hover:bg-[#1e0f3a] text-[#9d8060] hover:text-[#D4AF37] transition-all"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <button
            onClick={handleFit}
            title="Fit to Screen"
            className="p-1.5 rounded hover:bg-[#1e0f3a] text-[#9d8060] hover:text-[#D4AF37] transition-all"
          >
            <Maximize2 className="w-4 h-4" />
          </button>
          <button
            onClick={handleReheat}
            title="Re-heat Simulation"
            className="p-1.5 rounded hover:bg-[#1e0f3a] text-[#9d8060] hover:text-[#D4AF37] transition-all"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
