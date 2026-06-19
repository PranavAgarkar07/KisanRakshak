interface HeaderProps {
  lastUpdated: string | null;
  wsConnected: boolean;
  isLight: boolean;
  onToggleTheme: () => void;
}

export default function Header({ lastUpdated, wsConnected, isLight, onToggleTheme }: HeaderProps) {
  return (
    <header className="bg-slate-900 border-b border-slate-700 px-6 py-3 flex items-center justify-between">
      <div className="flex items-center gap-3">
        <img src="/logo.png" alt="KisanRakshak" className="w-10 h-10 rounded-lg object-cover" />
        <div>
          <h1 className="text-xl font-bold tracking-widest text-slate-100 font-mono">
            KISANRAKSHAK
          </h1>
          <p className="text-xs text-slate-400 tracking-wide font-mono">
            Farmer Distress Early Warning System
          </p>
        </div>
      </div>
      <div className="flex items-center gap-4 text-xs font-mono text-slate-400">
        {lastUpdated && (
          <span>
            LAST UPDATED: {lastUpdated}
          </span>
        )}
        <button
          onClick={onToggleTheme}
          className="flex items-center gap-1.5 px-2 py-1 rounded hover:bg-slate-800/50 transition-colors"
          title={isLight ? 'Switch to dark mode' : 'Switch to light mode'}
        >
          {isLight ? (
            <svg className="w-4 h-4" viewBox="0 0 20 20" fill="currentColor">
              <path d="M17.293 13.293A8 8 0 016.707 2.707a8.001 8.001 0 1010.586 10.586z" />
            </svg>
          ) : (
            <svg className="w-4 h-4" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M10 2a1 1 0 011 1v1a1 1 0 11-2 0V3a1 1 0 011-1zm4 8a4 4 0 11-8 0 4 4 0 018 0zm-.464 4.95l.707.707a1 1 0 001.414-1.414l-.707-.707a1 1 0 00-1.414 1.414zm2.12-10.607a1 1 0 010 1.414l-.706.707a1 1 0 11-1.414-1.414l.707-.707a1 1 0 011.414 0zM17 11a1 1 0 100-2h-1a1 1 0 100 2h1zm-7 4a1 1 0 011 1v1a1 1 0 11-2 0v-1a1 1 0 011-1zM5.05 6.464A1 1 0 106.465 5.05l-.708-.707a1 1 0 00-1.414 1.414l.707.707zm1.414 8.486l-.707.707a1 1 0 01-1.414-1.414l.707-.707a1 1 0 011.414 1.414zM4 11a1 1 0 100-2H3a1 1 0 000 2h1z" clipRule="evenodd" />
            </svg>
          )}
        </button>
        <div className="flex items-center gap-1.5">
          <span
            className={`w-2 h-2 rounded-full ${
              wsConnected ? 'bg-green-500' : 'bg-red-500'
            }`}
          />
          <span>{wsConnected ? 'LIVE' : 'OFFLINE'}</span>
        </div>
      </div>
    </header>
  );
}
