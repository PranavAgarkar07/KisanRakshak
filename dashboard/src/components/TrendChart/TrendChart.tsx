import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceLine,
  Area,
  CartesianGrid,
} from 'recharts';
import type { CDIHistoryPoint } from '../../types';

interface TrendChartProps {
  data: CDIHistoryPoint[] | null;
  loading?: boolean;
  compact?: boolean;
}

function CustomTooltip({ active, payload }: {
  active?: boolean;
  payload?: { value: number; payload: CDIHistoryPoint }[];
}) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <div className="bg-slate-800 border border-slate-600 rounded px-3 py-2 text-xs font-mono shadow-lg">
      <div className="text-slate-400">{p.date}</div>
      <div className="text-slate-100 font-bold">CDI: {p.cdi_score.toFixed(1)}</div>
      <div className="text-slate-500">{p.alert_level}</div>
    </div>
  );
}

export default function TrendChart({ data, loading, compact }: TrendChartProps) {
  const isLight = document.documentElement.classList.contains('light');
  if (loading && !data) {
    return (
      <div className="bg-slate-900 border border-slate-700 rounded p-4">
        <div className="h-4 w-32 bg-slate-700 rounded animate-pulse mb-3" />
        <div className="h-40 bg-slate-800 rounded animate-pulse" />
      </div>
    );
  }

  if (!data || data.length === 0) {
    return (
      <div className="bg-slate-900 border border-slate-700 rounded p-4 flex items-center justify-center h-48">
        <p className="text-slate-500 text-sm font-mono">No trend data available</p>
      </div>
    );
  }

  return (
    <div className="bg-slate-900 border border-slate-700 rounded p-4">
      <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3 font-mono">
        CDI Trend
      </h3>
      <div className={compact ? 'h-32' : 'h-48'}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={isLight ? '#e2e8f0' : '#334155'} />
            <XAxis
              dataKey="date"
              tick={{ fontSize: 10, fill: isLight ? '#64748b' : '#64748b' }}
              tickLine={false}
              axisLine={{ stroke: isLight ? '#cbd5e1' : '#475569' }}
              interval="preserveStartEnd"
            />
            <YAxis
              domain={[0, 100]}
              tick={{ fontSize: 10, fill: isLight ? '#64748b' : '#64748b' }}
              tickLine={false}
              axisLine={{ stroke: isLight ? '#cbd5e1' : '#475569' }}
              width={30}
            />
            <Tooltip content={<CustomTooltip />} />
            <defs>
              <linearGradient id="cdiGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#dc2626" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#dc2626" stopOpacity={0} />
              </linearGradient>
            </defs>
            <ReferenceLine y={70} stroke="#dc2626" strokeDasharray="3 3" strokeOpacity={0.5} />
            <ReferenceLine y={50} stroke="#ea580c" strokeDasharray="3 3" strokeOpacity={0.5} />
            <ReferenceLine y={30} stroke="#ca8a04" strokeDasharray="3 3" strokeOpacity={0.5} />
            <Area
              type="monotone"
              dataKey="cdi_score"
              fill="url(#cdiGradient)"
              stroke="none"
            />
            <Line
              type="monotone"
              dataKey="cdi_score"
              stroke="#dc2626"
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 4, fill: '#dc2626', stroke: '#fff' }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
