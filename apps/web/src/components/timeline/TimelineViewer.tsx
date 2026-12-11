import React, { useEffect, useState } from 'react';
import { Calendar, Filter, Sparkles, ChevronRight, Layers } from 'lucide-react';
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

  if (loading || !timelineData) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center text-[#D4AF37] font-mono text-xs bg-[#0a0806]">
        <div className="text-2xl animate-spin mb-3">𓆙</div>
        <span className="tracking-widest uppercase">Deciphering scientific lineage...</span>
      </div>
    );
  }

  // Filter events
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

  return (
    <div className="w-full h-full flex flex-col bg-[#0a0806] text-[#E8D5A3] overflow-hidden select-none">
      {/* Historical Era Header / Period Selector */}
      <div className="p-4 bg-[#0d0a14] border-b border-[rgba(212,175,55,0.2)] space-y-3 shadow-[0_4px_20px_rgba(0,0,0,0.5)]">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <span className="text-[#D4AF37] text-lg">𓇳</span>
            <h2 className="text-sm font-bold uppercase tracking-widest text-[#D4AF37] font-display">Temporal Chronicle (1940 — 2026)</h2>
          </div>
          <div className="text-xs font-mono text-[#9d8060]">
            {timelineData.total_events} celestial milestones
          </div>
        </div>

        {/* Periods Carousel / Badges */}
        <div className="flex items-center space-x-2 overflow-x-auto pb-1">
          <button
            onClick={() => { setSelectedPeriod(null); setSelectedDecade(null); }}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all ${
              !selectedPeriod && !selectedDecade
                ? 'bg-[rgba(212,175,55,0.18)] text-[#F0C040] border border-[rgba(212,175,55,0.5)] shadow-[0_0_12px_rgba(212,175,55,0.2)]'
                : 'bg-[#160b2c] text-[#9d8060] hover:text-[#E8D5A3] border border-[rgba(212,175,55,0.2)]'
            }`}
          >
            All Dynasties
          </button>
          {timelineData.periods.map(period => (
            <button
              key={period.name}
              onClick={() => { setSelectedPeriod(period.name); setSelectedDecade(null); }}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all ${
                selectedPeriod === period.name
                  ? 'bg-[rgba(212,175,55,0.18)] text-[#F0C040] border border-[rgba(212,175,55,0.5)] shadow-[0_0_12px_rgba(212,175,55,0.2)]'
                  : 'bg-[#160b2c] text-[#9d8060] hover:text-[#E8D5A3] border border-[rgba(212,175,55,0.2)]'
              }`}
            >
              {period.name} ({period.start}–{period.end})
            </button>
          ))}
        </div>

        {/* Decade Scrubber */}
        <div className="flex items-center space-x-1.5 pt-1">
          {Object.keys(timelineData.decades).sort().map(dec => (
            <button
              key={dec}
              onClick={() => { setSelectedDecade(dec); setSelectedPeriod(null); }}
              className={`px-3 py-1 rounded text-[11px] font-mono transition-all ${
                selectedDecade === dec
                  ? 'bg-[rgba(124,58,237,0.25)] text-[#c084fc] border border-[rgba(124,58,237,0.5)] shadow-[0_0_10px_rgba(124,58,237,0.2)]'
                  : 'bg-[#10071e] text-[#7a6040] hover:text-[#DCC580] border border-[rgba(212,175,55,0.15)]'
              }`}
            >
              {dec}
            </button>
          ))}
        </div>
      </div>

      {/* Chronological Stream */}
      <div className="flex-1 overflow-y-auto p-6 space-y-4">
        {displayedEvents.map((event, idx) => (
          <div
            key={event.id || idx}
            onClick={() => onSelectNode(event)}
            className="group relative flex items-start space-x-4 p-4 rounded-xl bg-[#130a24] hover:bg-[#1a0d33] border border-[rgba(212,175,55,0.18)] hover:border-[#D4AF37] hover:shadow-[0_0_20px_rgba(212,175,55,0.12)] transition-all cursor-pointer shadow-lg animate-fade-in"
          >
            {/* Year Badge */}
            <div className="flex flex-col items-center">
              <span className="text-sm font-mono font-bold text-[#F0C040] bg-[#1a0f00] px-3 py-1 rounded-md border border-[rgba(212,175,55,0.4)] shadow-[0_0_10px_rgba(212,175,55,0.2)]">
                {event.temporal_anchor || 'N/A'}
              </span>
              <div className="w-0.5 h-full bg-gradient-to-b from-[rgba(212,175,55,0.4)] to-transparent mt-2 group-hover:from-[#D4AF37] transition-colors"></div>
            </div>

            {/* Event Body */}
            <div className="flex-1 space-y-1.5">
              <div className="flex items-center space-x-2">
                <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-semibold ${
                  event.epistemic_status === 'VERIFIED' ? 'badge-verified' : 'badge-inferred'
                }`}>
                  {event.epistemic_status}
                </span>
                <span className="text-[10px] font-mono text-[#D4AF37] bg-[rgba(212,175,55,0.08)] px-2 py-0.5 rounded border border-[rgba(212,175,55,0.2)]">
                  {event.type}
                </span>
                <span className="text-xs text-[#c084fc] font-mono">
                  {event.domain}
                </span>
              </div>

              <h3 className="text-sm font-bold text-[#E8D5A3] group-hover:text-[#F0C040] transition-colors font-display">
                {event.name}
              </h3>

              <p className="text-xs text-[#B8A070] line-clamp-2 leading-relaxed font-serif">
                {event.description}
              </p>

              {event.subfields && event.subfields.length > 0 && (
                <div className="flex flex-wrap gap-1 pt-1">
                  {event.subfields.map(sf => (
                    <span key={sf} className="text-[10px] px-2 py-0.5 rounded-full bg-[#160b2c] text-[#9d8060] border border-[rgba(212,175,55,0.2)]">
                      {sf}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <ChevronRight className="w-5 h-5 text-[#7a6040] group-hover:text-[#D4AF37] transition-all self-center" />
          </div>
        ))}
      </div>
    </div>
  );
};
