import React, { useEffect, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { TimelineData, GraphNode } from '../../lib/types';
import { api } from '../../lib/api';

interface TimelineViewerProps {
  onSelectNode: (node: GraphNode) => void;
}

export const TimelineViewer: React.FC<TimelineViewerProps> = ({ onSelectNode }) => {
  const [timelineData, setTimelineData] = useState<TimelineData | null>(null);
  const [selectedPeriod, setSelectedPeriod] = useState<string | null>(null);
  const [selectedDecade, setSelectedDecade] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    setLoading(true);
    api.getTimeline(1940, 2026).then(data => {
      setTimelineData(data);
      setLoading(false);
    }).catch(err => {
      console.error(err);
      setLoading(false);
    });
  }, []);

  /* ── Loading state ───────────────────────────────────────────────── */
  if (loading || !timelineData) {
    return (
      <div
        className="w-full h-full flex flex-col items-center justify-center gap-3 select-none"
        style={{ background: '#0a0806' }}
      >
        <span
          className="text-4xl"
          style={{
            display: 'inline-block',
            animation: 'spin 2s linear infinite',
            color: '#D4AF37',
            filter: 'drop-shadow(0 0 8px rgba(212,175,55,0.5))',
          }}
        >
          𓆙
        </span>
        <span
          className="text-xs tracking-widest uppercase"
          style={{ color: '#9d8060', fontFamily: 'monospace' }}
        >
          Consulting the annals…
        </span>

        {/* Inline keyframe for the spinner */}
        <style>{`
          @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
          @keyframes goldPulse {
            0%, 100% { box-shadow: 0 0 0px rgba(212,175,55,0); }
            50%       { box-shadow: 0 0 18px rgba(212,175,55,0.35); }
          }
          @keyframes shimmer {
            0%   { background-position: -200% center; }
            100% { background-position:  200% center; }
          }
        `}</style>
      </div>
    );
  }

  /* ── Filter events ───────────────────────────────────────────────── */
  let displayedEvents = timelineData.chronological_stream;
  if (selectedDecade) {
    displayedEvents = timelineData.decades[selectedDecade] || [];
  } else if (selectedPeriod) {
    const period = timelineData.periods.find(p => p.name === selectedPeriod);
    if (period) {
      displayedEvents = timelineData.chronological_stream.filter(
        e => e.temporal_anchor && e.temporal_anchor >= period.start && e.temporal_anchor <= period.end
      );
    }
  }

  /* ── Shared button helpers ───────────────────────────────────────── */
  const periodActive: React.CSSProperties = {
    background: 'rgba(212,175,55,0.12)',
    border: '1px solid rgba(212,175,55,0.4)',
    color: '#D4AF37',
  };
  const periodInactive: React.CSSProperties = {
    background: 'rgba(255,255,255,0.03)',
    border: '1px solid rgba(212,175,55,0.1)',
    color: '#7a6040',
  };
  const decadeActive: React.CSSProperties = {
    background: 'rgba(124,58,237,0.2)',
    border: '1px solid rgba(124,58,237,0.4)',
    color: '#c084fc',
  };
  const decadeInactive: React.CSSProperties = {
    background: 'rgba(255,255,255,0.02)',
    border: '1px solid rgba(212,175,55,0.08)',
    color: '#7a6040',
  };

  return (
    <div
      className="w-full h-full flex flex-col overflow-hidden select-none"
      style={{ background: '#0a0806', color: '#E8D5A3' }}
    >
      {/* Inline keyframes */}
      <style>{`
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        @keyframes goldPulse {
          0%, 100% { box-shadow: 0 0 0px rgba(212,175,55,0); }
          50%       { box-shadow: 0 0 18px rgba(212,175,55,0.35); }
        }
      `}</style>

      {/* ── Header ──────────────────────────────────────────────────── */}
      <div
        className="p-4 space-y-3 shrink-0"
        style={{
          background: '#0d0a14',
          borderBottom: '1px solid rgba(212,175,55,0.2)',
        }}
      >
        {/* Title row */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2
              className="text-sm font-bold tracking-widest uppercase"
              style={{ color: '#D4AF37', letterSpacing: '0.18em' }}
            >
              𓇳&nbsp; Temporal Chronicle
            </h2>
            <span
              className="text-[10px] tracking-widest uppercase px-2 py-0.5 rounded"
              style={{
                color: '#9d8060',
                background: 'rgba(212,175,55,0.05)',
                border: '1px solid rgba(212,175,55,0.12)',
              }}
            >
              1940 – 2026
            </span>
          </div>
          <div
            className="text-[11px] tracking-wider font-mono"
            style={{ color: '#9d8060' }}
          >
            ✦ {timelineData.total_events} milestone breakthroughs
          </div>
        </div>

        {/* ── Period badges ────────────────────────────────────────── */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-thin">
          <button
            onClick={() => { setSelectedPeriod(null); setSelectedDecade(null); }}
            className="px-3 py-1.5 rounded text-xs font-medium whitespace-nowrap transition-all duration-300"
            style={!selectedPeriod && !selectedDecade ? periodActive : periodInactive}
          >
            ⊕ All Eras
          </button>
          {timelineData.periods.map(period => (
            <button
              key={period.name}
              onClick={() => { setSelectedPeriod(period.name); setSelectedDecade(null); }}
              className="px-3 py-1.5 rounded text-xs font-medium whitespace-nowrap transition-all duration-300"
              style={selectedPeriod === period.name ? periodActive : periodInactive}
            >
              {period.name}&nbsp;({period.start}–{period.end})
            </button>
          ))}
        </div>

        {/* ── Decade scrubber ──────────────────────────────────────── */}
        <div className="flex items-center flex-wrap gap-1.5 pt-0.5">
          {Object.keys(timelineData.decades).sort().map(dec => (
            <button
              key={dec}
              onClick={() => { setSelectedDecade(dec); setSelectedPeriod(null); }}
              className="px-2.5 py-1 rounded text-[11px] font-mono transition-all duration-300"
              style={selectedDecade === dec ? decadeActive : decadeInactive}
            >
              {dec}
            </button>
          ))}
        </div>
      </div>

      {/* ── Chronological stream ─────────────────────────────────────── */}
      <div className="flex-1 overflow-y-auto p-5 space-y-0">
        {displayedEvents.map((event, idx) => (
          <div key={event.id || idx} className="relative flex items-stretch gap-4">

            {/* ── Left column: year badge + connector ─────────────── */}
            <div className="flex flex-col items-center shrink-0" style={{ width: '3.5rem' }}>
              {/* Year badge */}
              <span
                className="text-[11px] font-mono font-bold px-1.5 py-1 rounded text-center whitespace-nowrap transition-all duration-300"
                style={{
                  color: '#D4AF37',
                  background: 'rgba(10,8,6,0.9)',
                  border: '1px solid rgba(212,175,55,0.35)',
                  boxShadow: '0 0 10px rgba(212,175,55,0.12)',
                  animation: 'goldPulse 3s ease-in-out infinite',
                  animationDelay: `${(idx % 5) * 0.4}s`,
                }}
              >
                {event.temporal_anchor || 'N/A'}
              </span>

              {/* Connector line — gold gradient, hidden after last item */}
              {idx < displayedEvents.length - 1 && (
                <div
                  className="w-px flex-1 mt-1"
                  style={{
                    minHeight: '1.5rem',
                    background: 'linear-gradient(to bottom, rgba(212,175,55,0.3) 0%, rgba(212,175,55,0.05) 100%)',
                  }}
                />
              )}
            </div>

            {/* ── Event card ──────────────────────────────────────── */}
            <div
              onClick={() => onSelectNode(event)}
              className="group flex-1 flex items-start gap-3 p-4 rounded-xl mb-4 cursor-pointer transition-all duration-300"
              style={{
                background: '#130a24',
                border: '1px solid rgba(212,175,55,0.12)',
              }}
              onMouseEnter={e => {
                (e.currentTarget as HTMLDivElement).style.borderColor = 'rgba(212,175,55,0.4)';
                (e.currentTarget as HTMLDivElement).style.boxShadow = '0 0 20px rgba(212,175,55,0.08)';
              }}
              onMouseLeave={e => {
                (e.currentTarget as HTMLDivElement).style.borderColor = 'rgba(212,175,55,0.12)';
                (e.currentTarget as HTMLDivElement).style.boxShadow = 'none';
              }}
            >
              {/* Body */}
              <div className="flex-1 space-y-2 min-w-0">
                {/* Meta row */}
                <div className="flex items-center flex-wrap gap-2">
                  {/* Epistemic status chip */}
                  <span
                    className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold"
                    style={
                      event.epistemic_status === 'VERIFIED'
                        ? {
                            background: 'rgba(212,175,55,0.12)',
                            color: '#D4AF37',
                            border: '1px solid rgba(212,175,55,0.3)',
                          }
                        : {
                            background: 'rgba(124,58,237,0.12)',
                            color: '#c084fc',
                            border: '1px solid rgba(124,58,237,0.3)',
                          }
                    }
                  >
                    {event.epistemic_status}
                  </span>

                  {/* Type chip */}
                  <span
                    className="text-[10px] font-mono px-1.5 py-0.5 rounded"
                    style={{
                      color: '#9d8060',
                      background: 'rgba(0,0,0,0.4)',
                      border: '1px solid rgba(212,175,55,0.1)',
                    }}
                  >
                    {event.type}
                  </span>

                  {/* Domain pill — purple */}
                  <span
                    className="text-[10px] font-mono px-2 py-0.5 rounded-full"
                    style={{
                      color: '#c084fc',
                      background: 'rgba(124,58,237,0.15)',
                      border: '1px solid rgba(124,58,237,0.25)',
                    }}
                  >
                    {event.domain}
                  </span>
                </div>

                {/* Title */}
                <h3
                  className="text-sm font-bold leading-snug transition-colors duration-300"
                  style={{ color: '#E8D5A3' }}
                  onMouseEnter={e => ((e.target as HTMLElement).style.color = '#F0C040')}
                  onMouseLeave={e => ((e.target as HTMLElement).style.color = '#E8D5A3')}
                >
                  {event.name}
                </h3>

                {/* Description */}
                <p
                  className="text-xs line-clamp-2 leading-relaxed"
                  style={{ color: '#9d8060' }}
                >
                  {event.description}
                </p>

                {/* Subfield chips */}
                {event.subfields && event.subfields.length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-0.5">
                    {event.subfields.map(sf => (
                      <span
                        key={sf}
                        className="text-[10px] px-2 py-0.5 rounded"
                        style={{
                          color: '#DCC580',
                          background: 'rgba(10,8,6,0.7)',
                          border: '1px solid rgba(212,175,55,0.18)',
                        }}
                      >
                        {sf}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Chevron */}
              <ChevronRight
                className="w-4 h-4 shrink-0 self-center transition-colors duration-300"
                style={{ color: 'rgba(212,175,55,0.35)' }}
                onMouseEnter={e => ((e.currentTarget as SVGElement).style.color = '#D4AF37')}
                onMouseLeave={e => ((e.currentTarget as SVGElement).style.color = 'rgba(212,175,55,0.35)')}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
