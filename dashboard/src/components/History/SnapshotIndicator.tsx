export default function SnapshotIndicator({ snapshotDate, onBackToLive }: {
  snapshotDate: string;
  onBackToLive: () => void;
}) {
  const d = new Date(snapshotDate);
  return (
    <div className="bg-amber-900/30 border border-amber-700 rounded px-3 py-2 flex items-center gap-2 animate-fade-in">
      <span className="text-amber-400 text-xs font-mono">⚠</span>
      <span className="text-amber-300 text-[10px] font-mono flex-1">
        Historical View — {d.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
      </span>
      <button
        onClick={onBackToLive}
        className="text-[10px] text-blue-400 hover:text-blue-300 font-mono border border-blue-700 px-2 py-0.5 rounded"
      >
        Back to Live
      </button>
    </div>
  );
}
