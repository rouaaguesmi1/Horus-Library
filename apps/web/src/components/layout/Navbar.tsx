import React from 'react';
import {
  Network,
  Clock,
  Compass,
  GitMerge,
  BookOpen,
  SplitSquareVertical,
  Bot,
  Search,
  Activity,
  Layers,
  Globe
} from 'lucide-react';

export type AppMode = 'graph' | 'timeline' | 'pathfinder' | 'bridges' | 'notes' | 'split' | 'harvester';

interface NavbarProps {
  currentMode: AppMode;
  onSelectMode: (mode: AppMode) => void;
  onOpenCommand: () => void;
  onOpenAgent: () => void;
  totalNodes: number;
  totalEdges: number;
}

/* ─── Shared style tokens ────────────────────────────────────────────── */
const GOLD           = '#D4AF37';
const GOLD_DIM       = '#9d8060';
const PARCHMENT      = '#E8D5A3';
const ACTIVE_BG      = 'rgba(212,175,55,0.12)';
const ACTIVE_BORDER  = 'rgba(212,175,55,0.35)';
const ACTIVE_SHADOW  = '0 0 12px rgba(212,175,55,0.2)';
const INACTIVE_COLOR = '#7a6040';

const modeButtonBase: React.CSSProperties = {
  display        : 'flex',
  alignItems     : 'center',
  gap            : '6px',
  padding        : '5px 11px',
  borderRadius   : '9999px',
  fontSize       : '11px',
  fontWeight     : 500,
  letterSpacing  : '0.04em',
  cursor         : 'pointer',
  transition     : 'all 300ms ease',
  border         : '1px solid transparent',
  background     : 'transparent',
  whiteSpace     : 'nowrap',
};

const activeStyle: React.CSSProperties = {
  background : ACTIVE_BG,
  border     : `1px solid ${ACTIVE_BORDER}`,
  color      : GOLD,
  boxShadow  : ACTIVE_SHADOW,
};

const inactiveStyle: React.CSSProperties = {
  color : INACTIVE_COLOR,
};

/* ─── Mode button ────────────────────────────────────────────────────── */
interface ModeBtnProps {
  mode       : AppMode;
  current    : AppMode;
  onClick    : () => void;
  icon       : React.ReactNode;
  label      : string;
  harvester? : boolean;
}

const ModeBtn: React.FC<ModeBtnProps> = ({ mode, current, onClick, icon, label, harvester }) => {
  const isActive = mode === current;

  const harvestActive: React.CSSProperties = {
    background : 'rgba(16,185,129,0.15)',
    border     : '1px solid rgba(16,185,129,0.35)',
    color      : '#6ee7b7',
    boxShadow  : '0 0 12px rgba(16,185,129,0.18)',
  };

  const computed: React.CSSProperties = isActive
    ? harvester ? harvestActive : activeStyle
    : inactiveStyle;

  return (
    <button
      onClick={onClick}
      style={{ ...modeButtonBase, ...computed }}
      onMouseEnter={e => {
        if (!isActive) {
          (e.currentTarget as HTMLButtonElement).style.color = PARCHMENT;
          (e.currentTarget as HTMLButtonElement).style.background = 'rgba(212,175,55,0.05)';
        }
      }}
      onMouseLeave={e => {
        if (!isActive) {
          (e.currentTarget as HTMLButtonElement).style.color = INACTIVE_COLOR;
          (e.currentTarget as HTMLButtonElement).style.background = 'transparent';
        }
      }}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
};

/* ─── Navbar ─────────────────────────────────────────────────────────── */
export const Navbar: React.FC<NavbarProps> = ({
  currentMode,
  onSelectMode,
  onOpenCommand,
  onOpenAgent,
  totalNodes,
  totalEdges,
}) => {
  return (
    <header
      style={{
        height          : '56px',
        background      : '#0d0a14',
        borderBottom    : '1px solid rgba(212,175,55,0.2)',
        display         : 'flex',
        alignItems      : 'center',
        justifyContent  : 'space-between',
        padding         : '0 16px',
        position        : 'relative',
        zIndex          : 30,
        userSelect      : 'none',
        /* Subtle inner glow along the bottom border */
        boxShadow       : '0 1px 0 0 rgba(212,175,55,0.05), 0 4px 24px rgba(0,0,0,0.6)',
      }}
    >
      {/* ── Brand & Stats ─────────────────────────────────────────────── */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        {/* Eye-of-Horus mark */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div
            style={{
              width          : '34px',
              height         : '34px',
              borderRadius   : '50%',
              border         : `1px solid rgba(212,175,55,0.45)`,
              background     : 'rgba(212,175,55,0.08)',
              boxShadow      : '0 0 14px rgba(212,175,55,0.22), inset 0 0 8px rgba(212,175,55,0.06)',
              display        : 'flex',
              alignItems     : 'center',
              justifyContent : 'center',
              fontSize       : '18px',
              lineHeight     : 1,
              flexShrink     : 0,
            }}
          >
            𓂀
          </div>

          <div>
            <h1
              style={{
                margin        : 0,
                fontSize      : '13px',
                fontWeight    : 700,
                letterSpacing : '0.22em',
                textTransform : 'uppercase',
                color         : GOLD,
                lineHeight    : 1.1,
                textShadow    : '0 0 18px rgba(212,175,55,0.35)',
              }}
            >
              HORUS
            </h1>
            <span
              style={{
                display       : 'inline-block',
                marginTop     : '2px',
                fontSize      : '9px',
                fontFamily    : 'monospace',
                letterSpacing : '0.12em',
                textTransform : 'uppercase',
                color         : '#C9A84C',
                background    : 'rgba(212,175,55,0.08)',
                border        : '1px solid rgba(212,175,55,0.2)',
                padding       : '1px 6px',
                borderRadius  : '3px',
              }}
            >
              Scientific Intelligence
            </span>
          </div>
        </div>

        {/* Node / Edge stat badges */}
        <div
          style={{
            display     : 'flex',
            alignItems  : 'center',
            gap         : '6px',
            paddingLeft : '14px',
            borderLeft  : '1px solid rgba(212,175,55,0.15)',
          }}
          className="hidden lg:flex"
        >
          <span
            style={{
              display      : 'flex',
              alignItems   : 'center',
              gap          : '5px',
              fontSize     : '11px',
              fontFamily   : 'monospace',
              color        : GOLD_DIM,
              background   : 'rgba(212,175,55,0.06)',
              border       : '1px solid rgba(212,175,55,0.15)',
              padding      : '2px 8px',
              borderRadius : '4px',
            }}
          >
            <span
              style={{
                width        : '6px',
                height       : '6px',
                borderRadius : '50%',
                background   : '#6ee7b7',
                boxShadow    : '0 0 6px rgba(110,231,183,0.6)',
                flexShrink   : 0,
              }}
            />
            {totalNodes} nodes
          </span>

          <span
            style={{
              display      : 'flex',
              alignItems   : 'center',
              gap          : '5px',
              fontSize     : '11px',
              fontFamily   : 'monospace',
              color        : GOLD_DIM,
              background   : 'rgba(212,175,55,0.06)',
              border       : '1px solid rgba(212,175,55,0.15)',
              padding      : '2px 8px',
              borderRadius : '4px',
            }}
          >
            <span
              style={{
                width        : '6px',
                height       : '6px',
                borderRadius : '50%',
                background   : GOLD,
                boxShadow    : '0 0 6px rgba(212,175,55,0.5)',
                flexShrink   : 0,
              }}
            />
            {totalEdges} edges
          </span>
        </div>
      </div>

      {/* ── Mode Switches ─────────────────────────────────────────────── */}
      <nav
        style={{
          display      : 'flex',
          alignItems   : 'center',
          gap          : '2px',
          background   : 'rgba(10,8,6,0.7)',
          padding      : '4px 6px',
          borderRadius : '9999px',
          border       : '1px solid rgba(212,175,55,0.15)',
          boxShadow    : 'inset 0 1px 0 rgba(212,175,55,0.05)',
        }}
      >
        <ModeBtn
          mode="graph" current={currentMode}
          onClick={() => onSelectMode('graph')}
          icon={<Network style={{ width: 13, height: 13 }} />}
          label="Knowledge Graph"
        />
        <ModeBtn
          mode="timeline" current={currentMode}
          onClick={() => onSelectMode('timeline')}
          icon={<Clock style={{ width: 13, height: 13 }} />}
          label="Timeline"
        />
        <ModeBtn
          mode="pathfinder" current={currentMode}
          onClick={() => onSelectMode('pathfinder')}
          icon={<Compass style={{ width: 13, height: 13 }} />}
          label="Pathfinder"
        />
        <ModeBtn
          mode="bridges" current={currentMode}
          onClick={() => onSelectMode('bridges')}
          icon={<GitMerge style={{ width: 13, height: 13 }} />}
          label="Cross-Domain Bridges"
        />
        <ModeBtn
          mode="notes" current={currentMode}
          onClick={() => onSelectMode('notes')}
          icon={<BookOpen style={{ width: 13, height: 13 }} />}
          label="Research Notes"
        />
        <ModeBtn
          mode="split" current={currentMode}
          onClick={() => onSelectMode('split')}
          icon={<SplitSquareVertical style={{ width: 13, height: 13 }} />}
          label="3-Pane IDE"
        />
        <ModeBtn
          mode="harvester" current={currentMode}
          onClick={() => onSelectMode('harvester')}
          icon={<Globe style={{ width: 13, height: 13 }} />}
          label="Harvester"
          harvester
        />
      </nav>

      {/* ── Command & Agent Trigger ───────────────────────────────────── */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        {/* Command Bar button */}
        <button
          onClick={onOpenCommand}
          style={{
            display      : 'flex',
            alignItems   : 'center',
            gap          : '7px',
            padding      : '5px 12px',
            borderRadius : '6px',
            background   : 'rgba(212,175,55,0.05)',
            border       : '1px solid rgba(212,175,55,0.18)',
            fontSize     : '12px',
            color        : '#9d8060',
            cursor       : 'pointer',
            transition   : 'all 300ms ease',
          }}
          onMouseEnter={e => {
            (e.currentTarget as HTMLButtonElement).style.background = 'rgba(212,175,55,0.1)';
            (e.currentTarget as HTMLButtonElement).style.color = PARCHMENT;
            (e.currentTarget as HTMLButtonElement).style.borderColor = 'rgba(212,175,55,0.3)';
          }}
          onMouseLeave={e => {
            (e.currentTarget as HTMLButtonElement).style.background = 'rgba(212,175,55,0.05)';
            (e.currentTarget as HTMLButtonElement).style.color = '#9d8060';
            (e.currentTarget as HTMLButtonElement).style.borderColor = 'rgba(212,175,55,0.18)';
          }}
        >
          <Search style={{ width: 13, height: 13, color: GOLD }} />
          <span>Command Bar</span>
          <kbd
            style={{
              fontSize     : '10px',
              fontFamily   : 'monospace',
              background   : 'rgba(10,8,6,0.8)',
              border       : '1px solid rgba(212,175,55,0.2)',
              padding      : '1px 5px',
              borderRadius : '3px',
              color        : GOLD_DIM,
              letterSpacing: '0.02em',
            }}
          >
            Ctrl+K
          </kbd>
        </button>

        {/* JARVIS Agent button */}
        <button
          onClick={onOpenAgent}
          style={{
            display      : 'flex',
            alignItems   : 'center',
            gap          : '6px',
            padding      : '5px 14px',
            borderRadius : '6px',
            background   : 'linear-gradient(135deg, rgba(212,175,55,0.18) 0%, rgba(124,58,237,0.18) 100%)',
            border       : `1px solid rgba(212,175,55,0.38)`,
            fontSize     : '12px',
            fontWeight   : 600,
            color        : '#F0C040',
            cursor       : 'pointer',
            boxShadow    : '0 0 14px rgba(212,175,55,0.14), 0 0 6px rgba(124,58,237,0.1)',
            transition   : 'all 300ms ease',
            letterSpacing: '0.04em',
          }}
          onMouseEnter={e => {
            (e.currentTarget as HTMLButtonElement).style.background =
              'linear-gradient(135deg, rgba(212,175,55,0.28) 0%, rgba(124,58,237,0.28) 100%)';
            (e.currentTarget as HTMLButtonElement).style.boxShadow =
              '0 0 22px rgba(212,175,55,0.28), 0 0 10px rgba(124,58,237,0.2)';
          }}
          onMouseLeave={e => {
            (e.currentTarget as HTMLButtonElement).style.background =
              'linear-gradient(135deg, rgba(212,175,55,0.18) 0%, rgba(124,58,237,0.18) 100%)';
            (e.currentTarget as HTMLButtonElement).style.boxShadow =
              '0 0 14px rgba(212,175,55,0.14), 0 0 6px rgba(124,58,237,0.1)';
          }}
        >
          <Bot
            style={{
              width     : 15,
              height    : 15,
              color     : GOLD,
              animation : 'pulse 2s cubic-bezier(0.4,0,0.6,1) infinite',
            }}
          />
          <span>JARVIS Agent</span>
        </button>
      </div>
    </header>
  );
};
