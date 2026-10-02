import React, { useState, useEffect, useCallback } from 'react';
import { Navbar, AppMode } from './components/layout/Navbar';
import { KnowledgeGraphViewer } from './components/graph/KnowledgeGraphViewer';
import { IntelligencePanel } from './components/inspector/IntelligencePanel';
import { TimelineViewer } from './components/timeline/TimelineViewer';
import { PathfinderViewer } from './components/pathfinder/PathfinderViewer';
import { CrossDomainBridges } from './components/bridges/CrossDomainBridges';
import { NotesWorkspace } from './components/notes/NotesWorkspace';
import { DocumentSplitView } from './components/layout/DocumentSplitView';
import { CommandPalette } from './components/command/CommandPalette';
import { AgentStreamModal } from './components/agent/AgentStreamModal';
import HarvesterPanel from './components/harvester/HarvesterPanel';
import { GraphData, GraphNode, GraphEdge } from './lib/types';
import { api } from './lib/api';

export const App: React.FC = () => {
  const [mode, setMode] = useState<AppMode>('graph');
  const [graphData, setGraphData] = useState<GraphData>({ nodes: [], edges: [] });
  const [selectedNode, setSelectedNode] = useState<GraphNode | null>(null);
  const [selectedEdge, setSelectedEdge] = useState<GraphEdge | null>(null);

  const [commandOpen, setCommandOpen] = useState<boolean>(false);
  const [agentOpen, setAgentOpen] = useState<boolean>(false);
  const [agentQuery, setAgentQuery] = useState<string>('Mathematical roots of transformers and cognitive attention');
  const [noteInitialTitle, setNoteInitialTitle] = useState<string | undefined>(undefined);

  const loadGraph = useCallback(async () => {
    try {
      const data = await api.getGraph({ limit: 300 });
      setGraphData(data);
      if (data.nodes.length > 0 && !selectedNode) {
        // default select Vaswani 2017 or first node
        const defaultNode = data.nodes.find(n => n.id === 'paper:vaswani_2017') || data.nodes[0];
        setSelectedNode(defaultNode);
      }
    } catch (e) {
      console.error('Failed to load graph data:', e);
    }
  }, [selectedNode]);

  useEffect(() => {
    loadGraph();
  }, []);

  // Keyboard Shortcuts (Section 47)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ctrl+K / Cmd+K
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen(prev => !prev);
      } else if (!commandOpen && !agentOpen) {
        if (e.key.toLowerCase() === 'g') setMode('graph');
        if (e.key.toLowerCase() === 't') setMode('timeline');
        if (e.key.toLowerCase() === 'n') setMode('notes');
        if (e.key.toLowerCase() === 'r' && selectedNode) {
          setAgentQuery(`Investigate intellectual roots of ${selectedNode.name}`);
          setAgentOpen(true);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [commandOpen, agentOpen, selectedNode]);

  const handleSelectNode = (node: GraphNode) => {
    setSelectedNode(node);
    setSelectedEdge(null);
  };

  const handleSelectEdge = (edge: GraphEdge) => {
    setSelectedEdge(edge);
  };

  const handleTriggerAgent = (query: string) => {
    setAgentQuery(query);
    setAgentOpen(true);
  };

  const handleTriggerPath = (sourceId: string, targetId: string) => {
    setMode('pathfinder');
  };

  const handleTriggerBridges = (domainA: string, domainB: string) => {
    setMode('bridges');
  };

  const handleCreateNoteForNode = (node: GraphNode) => {
    setNoteInitialTitle(node.name);
    setMode('notes');
  };

  return (
    <div className="flex flex-col w-screen h-screen overflow-hidden" style={{ background: '#0a0806', color: '#E8D5A3' }}>
      {/* Top Navigation */}
      <Navbar
        currentMode={mode}
        onSelectMode={(m) => setMode(m)}
        onOpenCommand={() => setCommandOpen(true)}
        onOpenAgent={() => setAgentOpen(true)}
        totalNodes={graphData.nodes.length}
        totalEdges={graphData.edges.length}
      />

      {/* Main Workspace Body */}
      <main className="flex-1 w-full h-[calc(100vh-56px)] flex overflow-hidden relative">
        {mode === 'graph' && (
          <div className="flex w-full h-full">
            <div className="flex-1 h-full relative">
              <KnowledgeGraphViewer
                graphData={graphData}
                selectedNodeId={selectedNode?.id || null}
                onSelectNode={handleSelectNode}
                onSelectEdge={handleSelectEdge}
              />
            </div>
            <IntelligencePanel
              node={selectedNode}
              selectedEdge={selectedEdge}
              onClose={() => {
                setSelectedNode(null);
                setSelectedEdge(null);
              }}
              onNavigateToNode={(nodeId) => {
                const target = graphData.nodes.find(n => n.id === nodeId);
                if (target) handleSelectNode(target);
              }}
              onCreateNoteForNode={handleCreateNoteForNode}
            />
          </div>
        )}

        {mode === 'timeline' && (
          <div className="flex w-full h-full">
            <div className="flex-1 h-full">
              <TimelineViewer onSelectNode={handleSelectNode} />
            </div>
            {selectedNode && (
              <IntelligencePanel
                node={selectedNode}
                selectedEdge={selectedEdge}
                onClose={() => setSelectedNode(null)}
                onNavigateToNode={(nodeId) => {
                  const target = graphData.nodes.find(n => n.id === nodeId);
                  if (target) handleSelectNode(target);
                }}
                onCreateNoteForNode={handleCreateNoteForNode}
              />
            )}
          </div>
        )}

        {mode === 'pathfinder' && (
          <div className="flex w-full h-full">
            <div className="flex-1 h-full">
              <PathfinderViewer nodes={graphData.nodes} onSelectNode={handleSelectNode} />
            </div>
            {selectedNode && (
              <IntelligencePanel
                node={selectedNode}
                selectedEdge={selectedEdge}
                onClose={() => setSelectedNode(null)}
                onNavigateToNode={(nodeId) => {
                  const target = graphData.nodes.find(n => n.id === nodeId);
                  if (target) handleSelectNode(target);
                }}
                onCreateNoteForNode={handleCreateNoteForNode}
              />
            )}
          </div>
        )}

        {mode === 'bridges' && (
          <div className="flex w-full h-full">
            <div className="flex-1 h-full">
              <CrossDomainBridges onSelectNode={handleSelectNode} />
            </div>
            {selectedNode && (
              <IntelligencePanel
                node={selectedNode}
                selectedEdge={selectedEdge}
                onClose={() => setSelectedNode(null)}
                onNavigateToNode={(nodeId) => {
                  const target = graphData.nodes.find(n => n.id === nodeId);
                  if (target) handleSelectNode(target);
                }}
                onCreateNoteForNode={handleCreateNoteForNode}
              />
            )}
          </div>
        )}

        {mode === 'notes' && (
          <NotesWorkspace
            initialNodeTitle={noteInitialTitle}
            onNavigateToNodeTitle={(title) => {
              const matched = graphData.nodes.find(n => n.name.toLowerCase() === title.toLowerCase());
              if (matched) {
                setSelectedNode(matched);
                setMode('graph');
              }
            }}
          />
        )}

        {mode === 'split' && (
          <DocumentSplitView
            graphData={graphData}
            selectedNode={selectedNode}
            selectedEdge={selectedEdge}
            onSelectNode={handleSelectNode}
            onSelectEdge={handleSelectEdge}
            onCloseInspector={() => {
              setSelectedNode(null);
              setSelectedEdge(null);
            }}
            onTriggerAgent={handleTriggerAgent}
            onCreateNote={handleCreateNoteForNode}
          />
        )}

        {mode === 'harvester' && (
          <div className="flex w-full h-full">
            <div className="w-[420px] h-full border-r border-gray-800 overflow-hidden">
              <HarvesterPanel
                selectedNode={selectedNode}
                onGraphUpdated={loadGraph}
              />
            </div>
            <div className="flex-1 h-full relative">
              <KnowledgeGraphViewer
                graphData={graphData}
                selectedNodeId={selectedNode?.id || null}
                onSelectNode={handleSelectNode}
                onSelectEdge={handleSelectEdge}
              />
            </div>
            {selectedNode && (
              <IntelligencePanel
                node={selectedNode}
                selectedEdge={selectedEdge}
                onClose={() => setSelectedNode(null)}
                onNavigateToNode={(nodeId) => {
                  const target = graphData.nodes.find(n => n.id === nodeId);
                  if (target) handleSelectNode(target);
                }}
                onCreateNoteForNode={handleCreateNoteForNode}
              />
            )}
          </div>
        )}
      </main>

      {/* Command Palette (Ctrl+K) */}
      <CommandPalette
        isOpen={commandOpen}
        onClose={() => setCommandOpen(false)}
        onSelectNode={handleSelectNode}
        onTriggerAgent={handleTriggerAgent}
        onTriggerPath={handleTriggerPath}
        onTriggerBridges={handleTriggerBridges}
      />

      {/* Real-Time JARVIS Agent Activity Modal */}
      <AgentStreamModal
        isOpen={agentOpen}
        initialQuery={agentQuery}
        onClose={() => setAgentOpen(false)}
        onSelectNode={handleSelectNode}
        onRefreshGraph={loadGraph}
      />
    </div>
  );
};

export default App;
