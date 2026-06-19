import { useState } from 'react';
import type { Notification } from '../../types';
import { downloadReport } from '../../services/pdf';
import NotificationDetail from './NotificationDetail';

function statusIcon(status: string): string {
  switch (status) {
    case 'delivered': return '✅';
    case 'sent': return '📨';
    case 'sending': return '⏳';
    case 'generating_pdf': return '📄';
    case 'pending': return '⏸';
    case 'failed': return '❌';
    default: return '○';
  }
}

function statusColor(status: string): string {
  switch (status) {
    case 'delivered': return 'text-green-400';
    case 'sent': return 'text-blue-400';
    case 'failed': return 'text-red-400';
    default: return 'text-yellow-400';
  }
}

function alertColor(level: string): string {
  switch (level) {
    case 'critical': return 'bg-alert-critical';
    case 'high': return 'bg-alert-high';
    case 'medium': return 'bg-alert-medium';
    default: return 'bg-slate-500';
  }
}

export default function NotificationPanel({ notifications, loading, onResend }: {
  notifications: Notification[];
  loading: boolean;
  onResend: (id: string) => void;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [districtFilter, setDistrictFilter] = useState<string>('all');

  const districts = [...new Set(notifications.map((n) => n.district_id))];

  const filtered = notifications.filter((n) => {
    if (statusFilter !== 'all' && n.status !== statusFilter) return false;
    if (districtFilter !== 'all' && n.district_id !== districtFilter) return false;
    return true;
  });

  const selected = notifications.find((n) => n.id === selectedId) || null;

  if (loading && notifications.length === 0) {
    return (
      <div className="bg-slate-900 border border-slate-700 rounded p-4">
        <div className="h-4 w-48 bg-slate-700 rounded animate-pulse mb-4" />
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-14 bg-slate-800 rounded animate-pulse mb-2" />
        ))}
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      <div className="bg-slate-900 border border-slate-700 rounded overflow-hidden flex flex-col flex-1">
        <div className="px-3 py-2 border-b border-slate-700 bg-slate-800/50">
          <h2 className="text-sm font-bold font-mono text-slate-200">NOTIFICATIONS</h2>
        </div>

        <div className="flex gap-2 px-3 py-2 border-b border-slate-700 bg-slate-900">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="bg-slate-800 border border-slate-700 rounded px-2 py-1 text-xs font-mono text-slate-300"
          >
            <option value="all">All Status</option>
            <option value="delivered">Delivered</option>
            <option value="sent">Sent</option>
            <option value="pending">Pending</option>
            <option value="failed">Failed</option>
          </select>
          <select
            value={districtFilter}
            onChange={(e) => setDistrictFilter(e.target.value)}
            className="bg-slate-800 border border-slate-700 rounded px-2 py-1 text-xs font-mono text-slate-300"
          >
            <option value="all">All Districts</option>
            {districts.map((d) => (
              <option key={d} value={d}>{d.charAt(0).toUpperCase() + d.slice(1)}</option>
            ))}
          </select>
          <span className="text-xs text-slate-500 font-mono ml-auto self-center">
            {filtered.length} of {notifications.length}
          </span>
        </div>

        <div className="overflow-y-auto flex-1 scrollbar-thin">
          {filtered.length === 0 ? (
            <div className="p-6 text-center text-slate-500 text-sm font-mono">
              No notifications found
            </div>
          ) : (
            filtered.map((notification) => (
              <div
                key={notification.id}
                className={`border-b border-slate-800 px-3 py-2.5 hover:bg-slate-800/50 cursor-pointer transition-colors ${
                  selectedId === notification.id ? 'bg-slate-800/50' : ''
                }`}
                onClick={() => setSelectedId(selectedId === notification.id ? null : notification.id)}
              >
                <div className="flex items-center gap-2">
                  <span className={`w-2 h-2 rounded-full shrink-0 ${alertColor(notification.alert_level)}`} />
                  <span className={`${statusColor(notification.status)} text-xs shrink-0`}>
                    {statusIcon(notification.status)}
                  </span>
                  <span className="text-slate-100 text-xs font-semibold flex-1 truncate">
                    {notification.district_name}
                  </span>
                  <span className="text-slate-300 text-xs tabular-nums">
                    CDI {notification.cdi_score.toFixed(1)}
                  </span>
                  <span className={`text-[10px] uppercase font-bold px-1.5 py-0.5 rounded ${
                    notification.alert_level === 'critical' ? 'bg-alert-critical text-white' :
                    notification.alert_level === 'high' ? 'bg-alert-high text-white' :
                    notification.alert_level === 'medium' ? 'bg-alert-medium text-black' :
                    'bg-slate-600 text-white'
                  }`}>
                    {notification.alert_level}
                  </span>
                </div>
                <div className="flex items-center gap-3 mt-1 ml-4">
                  <span className="text-[10px] text-slate-500 font-mono">
                    {new Date(notification.triggered_at).toLocaleString('en-IN')}
                  </span>
                  {notification.delivered_at && (
                    <span className="text-[10px] text-green-500 font-mono">
                      Delivered {new Date(notification.delivered_at).toLocaleTimeString('en-IN')}
                    </span>
                  )}
                  <button
                    onClick={(e) => { e.stopPropagation(); downloadReport(notification.id); }}
                    className="ml-auto text-[10px] text-blue-400 hover:text-blue-300 border border-slate-700 px-1.5 py-0.5 rounded"
                  >
                    Download PDF
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {selected && (
        <NotificationDetail
          notification={selected}
          onResend={onResend}
          onClose={() => setSelectedId(null)}
        />
      )}
    </div>
  );
}
