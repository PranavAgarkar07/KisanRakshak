import { useState } from 'react';
import type { CDISnapshot } from '../../types';

interface HistoryViewProps {
  snapshots: { snapshot_date: string }[];
  onSelectDate: (date: string) => void;
  onBackToLive: () => void;
  historicalSnapshot: CDISnapshot | null;
  viewingHistorical: boolean;
  loading: boolean;
}

const PRESETS = [
  { label: '1 Month', days: 30 },
  { label: '3 Months', days: 90 },
  { label: '6 Months', days: 180 },
];

export default function HistoryView({ snapshots, onSelectDate, onBackToLive, viewingHistorical, loading }: HistoryViewProps) {
  const [selectedPreset, setSelectedPreset] = useState<number | null>(null);
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');

  const filteredSnapshots = snapshots.filter((s) => {
    if (selectedPreset !== null) {
      const cutoff = new Date();
      cutoff.setDate(cutoff.getDate() - selectedPreset);
      return new Date(s.snapshot_date) >= cutoff;
    }
    if (customFrom && customTo) {
      return s.snapshot_date >= customFrom && s.snapshot_date <= customTo;
    }
    return true;
  });

  return (
    <div className="flex flex-col h-full">
      <div className="bg-slate-900 border border-slate-700 rounded overflow-hidden flex flex-col flex-1">
        <div className="px-3 py-2 border-b border-slate-700 bg-slate-800/50 flex items-center justify-between">
          <h2 className="text-sm font-bold font-mono text-slate-200">HISTORY</h2>
          {viewingHistorical && (
            <button
              onClick={onBackToLive}
              className="text-[10px] text-blue-400 hover:text-blue-300 font-mono border border-blue-700 px-2 py-0.5 rounded"
            >
              ◄ Back to Live
            </button>
          )}
        </div>

        <div className="px-3 py-2 border-b border-slate-700 space-y-2">
          <div className="flex gap-2">
            {PRESETS.map((p) => (
              <button
                key={p.label}
                onClick={() => {
                  setSelectedPreset(p.days);
                  setCustomFrom('');
                  setCustomTo('');
                }}
                className={`px-3 py-1 text-xs font-mono rounded border transition-colors ${
                  selectedPreset === p.days
                    ? 'bg-alert-critical border-alert-critical text-white'
                    : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {p.label}
              </button>
            ))}
            <button
              onClick={() => setSelectedPreset(null)}
              className={`px-3 py-1 text-xs font-mono rounded border transition-colors ${
                selectedPreset === null && (customFrom || customTo)
                  ? 'bg-alert-critical border-alert-critical text-white'
                  : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
              }`}
            >
              Custom
            </button>
          </div>

          <div className="flex gap-2 items-center">
            <input
              type="date"
              value={customFrom}
              onChange={(e) => { setCustomFrom(e.target.value); setSelectedPreset(null); }}
              className="bg-slate-800 border border-slate-700 rounded px-2 py-1 text-xs font-mono text-slate-300 flex-1"
            />
            <span className="text-slate-500 text-xs">to</span>
            <input
              type="date"
              value={customTo}
              onChange={(e) => { setCustomTo(e.target.value); setSelectedPreset(null); }}
              className="bg-slate-800 border border-slate-700 rounded px-2 py-1 text-xs font-mono text-slate-300 flex-1"
            />
          </div>
        </div>

        <div className="overflow-y-auto flex-1 scrollbar-thin">
          {loading ? (
            <div className="p-4 space-y-2">
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="h-8 bg-slate-800 rounded animate-pulse" />
              ))}
            </div>
          ) : filteredSnapshots.length === 0 ? (
            <div className="p-6 text-center text-slate-500 text-sm font-mono">
              No snapshots available for this period
            </div>
          ) : (
            filteredSnapshots.map((s) => {
              const d = new Date(s.snapshot_date);
              const isToday = s.snapshot_date === new Date().toISOString().split('T')[0];
              return (
                <button
                  key={s.snapshot_date}
                  onClick={() => onSelectDate(s.snapshot_date)}
                  className="w-full text-left px-3 py-2 border-b border-slate-800 hover:bg-slate-800/50 transition-colors flex items-center gap-3"
                >
                  <span className={`w-2 h-2 rounded-full shrink-0 ${isToday ? 'bg-green-500' : 'bg-slate-600'}`} />
                  <span className="text-xs font-mono text-slate-300">
                    {d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}
                  </span>
                  {isToday && (
                    <span className="text-[9px] text-green-500 font-mono font-bold">LIVE</span>
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>

      {viewingHistorical && (
        <div className="bg-blue-900/30 border border-blue-700 rounded px-3 py-2 mt-2 flex items-center gap-2">
          <span className="text-blue-400 text-xs font-mono">ⓘ</span>
          <span className="text-blue-300 text-[10px] font-mono flex-1">
            Viewing historical snapshot data. Rankings and alerts shown reflect the state at the selected date.
          </span>
        </div>
      )}
    </div>
  );
}
