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
import { TempleAtmosphere } from './components/brand/TempleAtmosphere';
import { RaSplash } from './components/brand/RaSplash';
import { GraphData, GraphNode, GraphEdge } from './lib/types';
import { api, errorMessage } from './lib/api';

const GRAPH_LIMIT = 1500;

/** True when a keystroke is meant for a text field, not a global shortcut. */
const isTypingTarget = (target: EventTarget | null) => {
  const el = target as HTMLElement | null;
  if (!el) return false;
  return el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName);
};

// Each chamber has its own address (#timeline, #notes, …) so it survives a reload and can be bookmarked
const CHAMBERS: AppMode[] = ['graph', 'timeline', 'pathfinder', 'bridges', 'notes', 'split', 'harvester'];
const chamberFromHash = (): AppMode => {
  const h = window.location.hash.replace('#', '') as AppMode;
  return CHAMBERS.includes(h) ? h : 'graph';
};

export const App: React.FC = () => {
  const [mode, setMode] = useState<AppMode>(chamberFromHash);

  useEffect(() => {
    const target = mode === 'graph' ? window.location.pathname + window.location.search : `#${mode}`;
    if ((window.location.hash.replace('#', '') || 'graph') !== mode) window.history.replaceState(null, '', target);
  }, [mode]);

  useEffect(() => {
    const onHash = () => setMode(chamberFromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  const [graphData, setGraphData] = useState<GraphData>({ nodes: [], edges: [] });
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedNode, setSelectedNode] = useState<GraphNode | null>(null);
  const [selectedEdge, setSelectedEdge] = useState<GraphEdge | null>(null);

  const [commandOpen, setCommandOpen] = useState<boolean>(false);
  const [agentOpen, setAgentOpen] = useState<boolean>(false);
  const [thothWorking, setThothWorking] = useState<boolean>(false);
  const [agentQuery, setAgentQuery] = useState<string>('Mathematical roots of transformers and cognitive attention');
  const [noteInitialTitle, setNoteInitialTitle] = useState<string | undefined>(undefined);
  const [pathRequest, setPathRequest] = useState<{ sourceId: string; targetId: string; nonce: number } | null>(null);
  const [bridgeRequest, setBridgeRequest] = useState<{ domainA: string; domainB: string; nonce: number } | null>(null);

  const loadGraph = useCallback(async () => {
    try {
      const data = await api.getGraph({ limit: GRAPH_LIMIT });
      setGraphData(data);
      setLoadError(null);
      setSelectedNode(prev => {
        // Keep the current selection, refreshed with the latest data
        if (prev) return data.nodes.find(n => n.id === prev.id) || prev;
        return data.nodes.find(n => n.id === 'paper:vaswani_2017') || data.nodes[0] || null;
      });
    } catch (e) {
      setLoadError(errorMessage(e));
    }
  }, []);

  useEffect(() => {
    loadGraph();
  }, [loadGraph]);

  const handleSelectNode = useCallback((node: GraphNode) => {
    setSelectedNode(node);
    setSelectedEdge(null);
  }, []);

  const handleSelectEdge = useCallback((edge: GraphEdge) => {
    setSelectedEdge(edge);
  }, []);

  const navigateToNode = useCallback(async (nodeId: string) => {
    const local = graphData.nodes.find(n => n.id === nodeId);
    if (local) {
      handleSelectNode(local);
      return;
    }
    try {
      const { node } = await api.getNode(nodeId);
      handleSelectNode(node);
    } catch (e) {
      console.error(e);
    }
  }, [graphData.nodes, handleSelectNode]);

  const handleTriggerAgent = useCallback((query: string) => {
    setAgentQuery(query);
    setAgentOpen(true);
  }, []);

  const handleTriggerPath = useCallback((sourceId: string, targetId: string) => {
    setPathRequest({ sourceId, targetId, nonce: Date.now() });
    setMode('pathfinder');
  }, []);

  const handleTriggerBridges = useCallback((domainA: string, domainB: string) => {
    setBridgeRequest({ domainA, domainB, nonce: Date.now() });
    setMode('bridges');
  }, []);

  const handleCreateNoteForNode = useCallback((node: GraphNode) => {
    setNoteInitialTitle(node.name);
    setMode('notes');
  }, []);

  // Global keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen(prev => !prev);
        return;
      }
      if (e.key === 'Escape') {
        if (selectedEdge) setSelectedEdge(null);
        return;
      }
      // Letter shortcuts must never fire while the user is typing (notes, search, inputs)
      if (commandOpen || agentOpen || e.ctrlKey || e.metaKey || e.altKey || isTypingTarget(e.target)) return;

      const key = e.key.toLowerCase();
      if (key === 'g') setMode('graph');
      else if (key === 't') setMode('timeline');
      else if (key === 'n') setMode('notes');
      else if (key === 'p') setMode('pathfinder');
      else if (key === 'b') setMode('bridges');
      else if (key === 'r' && selectedNode) {
        handleTriggerAgent(`Investigate intellectual roots of ${selectedNode.name}`);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [commandOpen, agentOpen, selectedNode, selectedEdge, handleTriggerAgent]);

  const inspector = (alwaysShow = false) =>
    (alwaysShow || selectedNode || selectedEdge) ? (
      <div className={`inspector-dock ${!selectedNode && !selectedEdge ? 'inspector-dock--empty' : ''}`}>
      <IntelligencePanel
        node={selectedNode}
        selectedEdge={selectedEdge}
        graphNodes={graphData.nodes}
        onClose={() => {
          if (selectedEdge) {
            setSelectedEdge(null);
          } else {
            setSelectedNode(null);
          }
        }}
        onNavigateToNode={navigateToNode}
        onCreateNoteForNode={handleCreateNoteForNode}
        onInvestigate={handleTriggerAgent}
        onGraphChanged={loadGraph}
      />
      </div>
    ) : null;

  const graphViewer = (
    <KnowledgeGraphViewer
      graphData={graphData}
      selectedNodeId={selectedNode?.id || null}
      onSelectNode={handleSelectNode}
      onSelectEdge={handleSelectEdge}
      onRefresh={loadGraph}
    />
  );

  return (
    <div className="flex flex-col w-screen h-screen overflow-hidden" style={{ color: '#E8D5A3' }}>
      <TempleAtmosphere />
      <RaSplash />
      <div className="relative z-10 flex flex-col w-full h-full min-h-0">
      <Navbar
        currentMode={mode}
        onSelectMode={(m) => setMode(m)}
        onOpenCommand={() => setCommandOpen(true)}
        onOpenAgent={() => setAgentOpen(true)}
        totalNodes={graphData.metrics?.total_nodes ?? graphData.nodes.length}
        totalEdges={graphData.metrics?.total_edges ?? graphData.edges.length}
        thothWorking={thothWorking}
      />

      {loadError && (
        <div role="alert" className="px-5 py-2 text-xs flex items-center justify-between surface-deep border-b" style={{ borderColor: 'rgba(214,108,112,0.4)', color: '#F2B4B6' }}>
          <span>The archive cannot be reached: {loadError}</span>
          <button onClick={loadGraph} className="btn-rite btn-rite--danger btn-rite--sm">Try again</button>
        </div>
      )}

      <main key={mode} className="chamber-enter flex-1 w-full min-h-0 flex overflow-hidden relative">
        {mode === 'graph' && (
          <div className="flex w-full h-full">
            <div className="flex-1 min-w-0 h-full relative">{graphViewer}</div>
            {inspector(true)}
          </div>
        )}

        {mode === 'timeline' && (
          <div className="flex w-full h-full">
            <div className="flex-1 h-full">
              <TimelineViewer onSelectNode={handleSelectNode} selectedNodeId={selectedNode?.id || null} edges={graphData.edges} />
            </div>
            {inspector()}
          </div>
        )}

        {mode === 'pathfinder' && (
          <div className="flex w-full h-full">
            <div className="flex-1 h-full">
              <PathfinderViewer nodes={graphData.nodes} onSelectNode={handleSelectNode} request={pathRequest} />
            </div>
            {inspector()}
          </div>
        )}

        {mode === 'bridges' && (
          <div className="flex w-full h-full">
            <div className="flex-1 h-full">
              <CrossDomainBridges onSelectNode={handleSelectNode} request={bridgeRequest} />
            </div>
            {inspector()}
          </div>
        )}

        {mode === 'notes' && (
          <NotesWorkspace
            initialNodeTitle={noteInitialTitle}
            onInitialTitleConsumed={() => setNoteInitialTitle(undefined)}
            onNotesChanged={loadGraph}
            onNavigateToNodeTitle={async (title) => {
              const matched = graphData.nodes.find(n => n.name.toLowerCase() === title.toLowerCase())
                || (await api.searchHybrid(title).catch(() => ({ results: [] }))).results
                  .map(r => r.node)
                  .find(n => n.name.toLowerCase() === title.toLowerCase());
              if (matched) {
                handleSelectNode(matched);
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
            onNavigateToNode={navigateToNode}
            onGraphChanged={loadGraph}
          />
        )}

        {mode === 'harvester' && (
          <div className="flex w-full h-full">
            <div className="w-full max-w-[420px] md:w-[420px] h-full border-r border-temple-line overflow-hidden flex-shrink-0">
              <HarvesterPanel selectedNode={selectedNode} onGraphUpdated={loadGraph} onSelectNode={handleSelectNode} />
            </div>
            <div className="flex-1 min-w-0 h-full relative">{graphViewer}</div>
            {inspector()}
          </div>
        )}
      </main>

      <CommandPalette
        isOpen={commandOpen}
        onClose={() => setCommandOpen(false)}
        onSelectNode={(node) => {
          handleSelectNode(node);
          if (mode === 'notes' || mode === 'harvester') setMode('graph');
        }}
        onTriggerAgent={handleTriggerAgent}
        onTriggerPath={handleTriggerPath}
        onTriggerBridges={handleTriggerBridges}
      />

      <AgentStreamModal
        isOpen={agentOpen}
        initialQuery={agentQuery}
        onClose={() => setAgentOpen(false)}
        onSelectNode={(node) => {
          handleSelectNode(node);
          setAgentOpen(false);
          setMode('graph');
        }}
        onRefreshGraph={loadGraph}
        onRunningChange={setThothWorking}
        onOpenNotes={() => {
          setAgentOpen(false);
          setMode('notes');
        }}
      />
      </div>
    </div>
  );
};

export default App;
