import type { Notification } from '../../types';
import { downloadReport, openReportInNewTab } from '../../services/pdf';

export default function NotificationDetail({ notification, onResend, onClose }: {
  notification: Notification;
  onResend: (id: string) => void;
  onClose: () => void;
}) {
  return (
    <div className="bg-slate-900 border border-slate-700 rounded p-4 space-y-3 animate-fade-in">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-bold font-mono text-slate-200">NOTIFICATION DETAIL</h3>
        <button onClick={onClose} className="text-slate-500 hover:text-slate-300 text-xs">✕</button>
      </div>

      <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs font-mono">
        <div>
          <span className="text-slate-500">District</span>
          <div className="text-slate-100 font-semibold">{notification.district_name}</div>
        </div>
        <div>
          <span className="text-slate-500">Status</span>
          <div className={`font-semibold ${notification.status === 'delivered' ? 'text-green-400' : notification.status === 'failed' ? 'text-red-400' : 'text-yellow-400'}`}>
            {notification.status.toUpperCase()}
          </div>
        </div>
        <div>
          <span className="text-slate-500">CDI Score</span>
          <div className="text-slate-100">{notification.cdi_score.toFixed(1)}</div>
        </div>
        <div>
          <span className="text-slate-500">Alert Level</span>
          <div className={`font-bold ${
            notification.alert_level === 'critical' ? 'text-red-400' :
            notification.alert_level === 'high' ? 'text-orange-400' :
            notification.alert_level === 'medium' ? 'text-yellow-400' : 'text-green-400'
          }`}>{notification.alert_level.toUpperCase()}</div>
        </div>
        <div>
          <span className="text-slate-500">Triggered</span>
          <div className="text-slate-100">{new Date(notification.triggered_at).toLocaleString('en-IN')}</div>
        </div>
        <div>
          <span className="text-slate-500">Delivery</span>
          <div className="text-slate-100">{notification.delivery_method.toUpperCase()}</div>
        </div>
        {notification.sent_at && (
          <div>
            <span className="text-slate-500">Sent At</span>
            <div className="text-slate-100">{new Date(notification.sent_at).toLocaleString('en-IN')}</div>
          </div>
        )}
        {notification.delivered_at && (
          <div>
            <span className="text-slate-500">Delivered At</span>
            <div className="text-green-400">{new Date(notification.delivered_at).toLocaleString('en-IN')}</div>
          </div>
        )}
      </div>

      {notification.recipients_snapshot.length > 0 && (
        <div>
          <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1.5 font-mono">Recipients</div>
          <div className="space-y-1">
            {notification.recipients_snapshot.map((r, i) => (
              <div key={i} className="flex items-center gap-2 text-[10px] text-slate-400 font-mono">
                <span className="w-1.5 h-1.5 rounded-full bg-slate-600 shrink-0" />
                <span className="text-slate-300">{r.name}</span>
                <span className="text-slate-500">— {r.designation}</span>
                <span className="text-slate-500">{r.email}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {notification.error_message && (
        <div className="text-[10px] text-red-400 font-mono bg-red-900/20 border border-red-800 rounded p-2">
          Error: {notification.error_message}
        </div>
      )}

      <div className="flex gap-2 pt-1">
        <button
          onClick={() => downloadReport(notification.id)}
          className="flex-1 bg-alert-low text-white text-xs font-bold font-mono py-1.5 rounded hover:opacity-90 transition-opacity"
        >
          📄 Download PDF
        </button>
        <button
          onClick={() => openReportInNewTab(notification.id)}
          className="flex-1 bg-slate-700 text-slate-200 text-xs font-bold font-mono py-1.5 rounded hover:bg-slate-600 transition-colors"
        >
          👁 View Report
        </button>
        <button
          onClick={() => onResend(notification.id)}
          className="flex-1 bg-slate-700 text-slate-200 text-xs font-bold font-mono py-1.5 rounded hover:bg-slate-600 transition-colors"
        >
          🔄 Resend
        </button>
      </div>
    </div>
  );
}
