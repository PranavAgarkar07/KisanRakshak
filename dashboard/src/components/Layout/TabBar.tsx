export default function TabBar({ activeTab, onTabChange, notificationCount }: {
  activeTab: string;
  onTabChange: (tab: string) => void;
  notificationCount: number;
}) {
  const tabs = [
    { id: 'dashboard', label: 'Dashboard', icon: '◉' },
    { id: 'notifications', label: 'Notifications', icon: '⚙', badge: notificationCount },
    { id: 'history', label: 'History', icon: '↻' },
  ];
  return (
    <nav className="flex gap-0 px-3 border-b border-slate-700 bg-slate-900/50">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          onClick={() => onTabChange(tab.id)}
          className={`flex items-center gap-1.5 px-4 py-2 text-xs font-mono border-b-2 transition-colors ${
            activeTab === tab.id
              ? 'border-alert-critical text-slate-100'
              : 'border-transparent text-slate-500 hover:text-slate-300 hover:border-slate-600'
          }`}
        >
          <span>{tab.icon}</span>
          <span>{tab.label}</span>
          {tab.badge !== undefined && tab.badge > 0 && (
            <span className="bg-alert-critical text-white text-[9px] font-bold px-1.5 py-0.5 rounded-full leading-none">
              {tab.badge}
            </span>
          )}
        </button>
      ))}
    </nav>
  );
}
