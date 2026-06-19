import type { CDIResult, FeatureContribution } from '../../types';

function alertBadge(level: string) {
  const colors: Record<string, string> = {
    critical: 'bg-alert-critical text-white',
    high: 'bg-alert-high text-white',
    medium: 'bg-alert-medium text-black',
    low: 'bg-alert-low text-white',
  };
  return (
    <span className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-wider ${colors[level] || 'bg-slate-600 text-white'}`}>
      {level}
    </span>
  );
}

function trendSymbol(trend: string): string {
  switch (trend) {
    case 'up': return '▲';
    case 'down': return '▼';
    default: return '→';
  }
}

function trendColor(trend: string): string {
  switch (trend) {
    case 'up': return 'text-red-400';
    case 'down': return 'text-green-400';
    default: return 'text-slate-400';
  }
}

interface DistrictDetailProps {
  cdi: CDIResult | null;
  loading: boolean;
}

function ContributionBar({ feature }: { feature: FeatureContribution }) {
  const width = Math.min(Math.abs(feature.contribution) * 100, 100);
  const barColor = feature.impact_direction === 'positive' ? 'bg-alert-critical' : 'bg-alert-low';

  return (
    <div className="flex items-center gap-2 text-xs font-mono mb-1.5">
      <span className="w-28 text-slate-400 truncate shrink-0" title={feature.name}>
        {feature.name}
      </span>
      <div className="flex-1 h-3 bg-slate-800 rounded overflow-hidden">
        <div
          className={`h-full rounded ${barColor}`}
          style={{ width: `${width}%` }}
        />
      </div>
      <span className="w-16 text-right tabular-nums text-slate-300">
        {feature.contribution > 0 ? '+' : ''}{feature.contribution.toFixed(2)}
      </span>
    </div>
  );
}

export default function DistrictDetail({ cdi, loading }: DistrictDetailProps) {
  if (loading && !cdi) {
    return (
      <div className="bg-slate-900 border border-slate-700 rounded p-4">
        <div className="h-5 w-40 bg-slate-700 rounded animate-pulse mb-3" />
        <div className="h-3 w-24 bg-slate-700 rounded animate-pulse mb-4" />
        <div className="space-y-2">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-3 bg-slate-800 rounded animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (!cdi) {
    return (
      <div className="bg-slate-900 border border-slate-700 rounded p-6 flex items-center justify-center">
        <p className="text-slate-500 text-sm font-mono text-center">
          Select a district on the map to view details
        </p>
      </div>
    );
  }

  const positiveContributions = cdi.feature_breakdown.filter((f) => f.impact_direction === 'positive');
  const negativeContributions = cdi.feature_breakdown.filter((f) => f.impact_direction === 'negative');

  return (
    <div className="bg-slate-900 border border-slate-700 rounded p-4 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold font-mono text-slate-100">{cdi.district_name}</h2>
          <p className="text-xs text-slate-500 font-mono">{cdi.state}</p>
        </div>
        {alertBadge(cdi.alert_level)}
      </div>

      <div className="flex items-end gap-3">
        <span className="text-3xl font-bold font-mono tabular-nums text-slate-100">
          {cdi.cdi_score.toFixed(1)}
        </span>
        <span className="text-xs text-slate-500 font-mono mb-1">CDI</span>
        <span className={`text-sm font-mono mb-1 ${trendColor(cdi.trend)}`}>
          {trendSymbol(cdi.trend)} {cdi.trend_pct > 0 ? '+' : ''}{cdi.trend_pct.toFixed(1)}%
        </span>
      </div>

      <div>
        <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 font-mono">
          Risk Contributions
        </h3>
        {cdi.feature_breakdown.length === 0 && (
          <p className="text-xs text-slate-600 font-mono">No feature data available</p>
        )}
        {positiveContributions.map((f) => (
          <ContributionBar key={f.name} feature={f} />
        ))}
        {negativeContributions.map((f) => (
          <ContributionBar key={f.name} feature={f} />
        ))}
      </div>

      <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-800">
        <div className="text-center">
          <div className="text-lg font-bold tabular-nums text-slate-100 font-mono">
            {cdi.feature_breakdown.find(f => f.name.toLowerCase().includes('price'))?.value.toFixed(1) ?? '--'}
          </div>
          <div className="text-[10px] text-slate-500 font-mono">Price Vol %</div>
        </div>
        <div className="text-center">
          <div className="text-lg font-bold tabular-nums text-slate-100 font-mono">
            {cdi.feature_breakdown.find(f => f.name.toLowerCase().includes('rainfall'))?.value.toFixed(1) ?? '--'}
          </div>
          <div className="text-[10px] text-slate-500 font-mono">Rainfall mm</div>
        </div>
        <div className="text-center">
          <div className="text-lg font-bold tabular-nums text-slate-100 font-mono">
            {cdi.feature_breakdown.find(f => f.name.toLowerCase().includes('ndvi') || f.name.toLowerCase().includes('veg'))?.value.toFixed(2) ?? '--'}
          </div>
          <div className="text-[10px] text-slate-500 font-mono">NDVI</div>
        </div>
      </div>
    </div>
  );
}
