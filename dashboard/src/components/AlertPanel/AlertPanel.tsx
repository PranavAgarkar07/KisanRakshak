import { useState } from 'react';
import type { Alert } from '../../types';

function alertColor(level: string): string {
  switch (level) {
    case 'critical': return 'bg-alert-critical';
    case 'high': return 'bg-alert-high';
    case 'medium': return 'bg-alert-medium';
    case 'low': return 'bg-alert-low';
    default: return 'bg-slate-500';
  }
}

function trendArrow(trend: string): string {
  switch (trend) {
    case 'up': return '▲';
    case 'down': return '▼';
    default: return '→';
  }
}

interface AlertPanelProps {
  alerts: Alert[];
  loading?: boolean;
}

export default function AlertPanel({ alerts, loading = false }: AlertPanelProps) {
  const [acknowledged, setAcknowledged] = useState<Set<string>>(new Set());

  const sorted = (alerts ?? [])
    .filter((a) => !acknowledged.has(a.id))
    .sort((a, b) => b.cdi_score - a.cdi_score);

  const criticalCount = sorted.filter((a) => a.alert_level === 'critical').length;

  const handleAck = (id: string) => {
    setAcknowledged((prev) => new Set(prev).add(id));
  };

  if (loading && !alerts) {
    return (
      <div className="bg-slate-900 border border-slate-700 rounded p-3">
        <div className="h-4 w-40 bg-slate-700 rounded animate-pulse mb-3" />
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-10 bg-slate-800 rounded animate-pulse mb-2" />
        ))}
      </div>
    );
  }

  return (
    <div className="bg-slate-900 border border-slate-700 rounded overflow-hidden flex flex-col max-h-[320px]">
      <div className="flex items-center justify-between px-3 py-2 border-b border-slate-700 bg-slate-800/50">
        <h2 className="text-sm font-bold font-mono text-slate-200">
          ⚠ CRITICAL ALERTS
        </h2>
        <span className="bg-alert-critical text-white text-[10px] font-bold px-1.5 py-0.5 rounded font-mono">
          {criticalCount}
        </span>
      </div>
      <div className="overflow-y-auto flex-1 scrollbar-thin">
        {sorted.length === 0 ? (
          <div className="p-4 text-center text-alert-low text-sm font-mono">
            No critical alerts
          </div>
        ) : (
          sorted.slice(0, 20).map((alert) => (
            <div
              key={alert.id}
              className="flex items-center gap-2 px-3 py-2 border-b border-slate-800 hover:bg-slate-800/50 text-xs font-mono"
            >
              <span className={`w-2 h-2 rounded-full shrink-0 ${alertColor(alert.alert_level)}`} />
              <span className="text-slate-100 font-semibold truncate flex-1">
                {alert.district_name}
              </span>
              <span className="text-slate-300 tabular-nums">{alert.cdi_score.toFixed(1)}</span>
              <span className={`text-[10px] ${
                alert.alert_level === 'critical' ? 'text-red-400' :
                alert.alert_level === 'high' ? 'text-orange-400' : 'text-slate-500'
              }`}>
                {trendArrow('up')}
              </span>
              <button
                onClick={() => handleAck(alert.id)}
                className="text-[10px] text-slate-500 hover:text-slate-300 border border-slate-700 px-1.5 py-0.5 rounded"
              >
                ACK
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
