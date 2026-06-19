import { useState, useEffect, useCallback, useRef } from 'react';
import Header from './components/Layout/Header';
import Footer from './components/Layout/Footer';
import TabBar from './components/Layout/TabBar';
import MapView from './components/MapView/MapView';
import AlertPanel from './components/AlertPanel/AlertPanel';
import DistrictDetail from './components/DistrictDetail/DistrictDetail';
import TrendChart from './components/TrendChart/TrendChart';
import NotificationPanel from './components/Notifications/NotificationPanel';
import HistoryView from './components/History/HistoryView';
import SnapshotIndicator from './components/History/SnapshotIndicator';
import { useWebSocket } from './hooks/useWebSocket';
import { useAlerts, useCDIRankings, useDistrictCDI, useDistrictHistory } from './hooks/useCDI';
import { useNotifications } from './hooks/useNotifications';
import { fetchSnapshots, fetchSnapshot, generateSnapshot } from './api/client';
import type { CDIRanking, Alert, CDIResult, CDIHistoryPoint, CDISnapshot } from './types';

const MOCK_RANKINGS: CDIRanking[] = [
  { rank: 1, district_id: 'yavatmal', district_name: 'Yavatmal', state: 'Maharashtra', cdi_score: 82.4, alert_level: 'critical', trend: 'up', trend_pct: 12.3 },
  { rank: 2, district_id: 'wardha', district_name: 'Wardha', state: 'Maharashtra', cdi_score: 74.1, alert_level: 'critical', trend: 'up', trend_pct: 8.7 },
  { rank: 3, district_id: 'buldhana', district_name: 'Buldhana', state: 'Maharashtra', cdi_score: 65.3, alert_level: 'high', trend: 'up', trend_pct: 5.2 },
  { rank: 4, district_id: 'akola', district_name: 'Akola', state: 'Maharashtra', cdi_score: 58.7, alert_level: 'high', trend: 'stable', trend_pct: 1.2 },
  { rank: 5, district_id: 'amravati', district_name: 'Amravati', state: 'Maharashtra', cdi_score: 52.0, alert_level: 'high', trend: 'down', trend_pct: -3.4 },
  { rank: 6, district_id: 'nagpur', district_name: 'Nagpur', state: 'Maharashtra', cdi_score: 45.2, alert_level: 'medium', trend: 'down', trend_pct: -6.1 },
  { rank: 7, district_id: 'washim', district_name: 'Washim', state: 'Maharashtra', cdi_score: 42.8, alert_level: 'medium', trend: 'up', trend_pct: 4.5 },
  { rank: 8, district_id: 'hingoli', district_name: 'Hingoli', state: 'Maharashtra', cdi_score: 38.5, alert_level: 'medium', trend: 'stable', trend_pct: 0.8 },
  { rank: 9, district_id: 'parbhani', district_name: 'Parbhani', state: 'Maharashtra', cdi_score: 28.3, alert_level: 'low', trend: 'down', trend_pct: -2.1 },
  { rank: 10, district_id: 'nanded', district_name: 'Nanded', state: 'Maharashtra', cdi_score: 22.6, alert_level: 'low', trend: 'down', trend_pct: -4.3 },
];

const MOCK_ALERTS: Alert[] = [
  { id: 'a1', district_id: 'yavatmal', district_name: 'Yavatmal', cdi_score: 82.4, alert_level: 'critical', triggered_at: new Date().toISOString(), acknowledged: false },
  { id: 'a2', district_id: 'wardha', district_name: 'Wardha', cdi_score: 74.1, alert_level: 'critical', triggered_at: new Date().toISOString(), acknowledged: false },
  { id: 'a3', district_id: 'buldhana', district_name: 'Buldhana', cdi_score: 65.3, alert_level: 'high', triggered_at: new Date().toISOString(), acknowledged: false },
];

function generateMockHistory(districtId: string): CDIHistoryPoint[] {
  const ranking = MOCK_RANKINGS.find(r => r.district_id === districtId);
  const baseScore = ranking?.cdi_score ?? 50;
  const trendDir = ranking?.trend === 'up' ? 1 : ranking?.trend === 'down' ? -1 : 0;
  const trendMag = Math.abs(ranking?.trend_pct ?? 0) * 0.3;
  const points: CDIHistoryPoint[] = [];
  let drift = 0;
  let prevScore = baseScore;
  for (let i = 30; i >= 0; i--) {
    const date = new Date();
    date.setDate(date.getDate() - i);
    const weeklyCycle = Math.sin(i * Math.PI / 7) * 3;
    const dailyNoise = (Math.random() - 0.5) * 6;
    const meanReversion = (baseScore - prevScore) * 0.1;
    drift += (Math.random() - 0.5 + trendDir * 0.3) * trendMag;
    const raw = prevScore + drift + dailyNoise + weeklyCycle + meanReversion;
    const score = Math.max(5, Math.min(95, Math.round(raw * 10) / 10));
    prevScore = score;
    const level = score >= 70 ? 'critical' : score >= 50 ? 'high' : score >= 30 ? 'medium' : 'low';
    points.push({
      date: date.toISOString().split('T')[0],
      cdi_score: score,
      alert_level: level,
    });
  }
  return points;
}

function generateMockCDI(districtId: string): CDIResult {
  const ranking = MOCK_RANKINGS.find(r => r.district_id === districtId);
  if (!ranking) {
    return {
      district_id: districtId, district_name: districtId, state: 'Maharashtra',
      cdi_score: 0, alert_level: 'low', trend: 'stable', trend_pct: 0,
      feature_breakdown: [], last_updated: new Date().toISOString(),
    };
  }
  return {
    district_id: ranking.district_id,
    district_name: ranking.district_name,
    state: ranking.state,
    cdi_score: ranking.cdi_score,
    alert_level: ranking.alert_level as CDIResult['alert_level'],
    trend: ranking.trend as CDIResult['trend'],
    trend_pct: ranking.trend_pct,
    feature_breakdown: [
      { name: 'Price Volatility', value: 18.5, contribution: 0.35, unit: '%', impact_direction: 'positive' },
      { name: 'Rainfall Deficit', value: -42.0, contribution: 0.28, unit: 'mm', impact_direction: 'positive' },
      { name: 'NDVI Anomaly', value: -0.12, contribution: 0.22, unit: 'NDVI', impact_direction: 'positive' },
      { name: 'Groundwater Depth', value: 8.3, contribution: -0.08, unit: 'm', impact_direction: 'negative' },
    ],
    last_updated: new Date().toISOString(),
  };
}

function getLastUpdated(rankings: CDIRanking[] | null): string | null {
  if (!rankings || rankings.length === 0) return null;
  return new Date().toLocaleTimeString('en-IN', { hour12: false });
}

export default function App() {
  const [selectedDistrict, setSelectedDistrict] = useState<string | null>(null);
  const [isLight, setIsLight] = useState(() => {
    const stored = localStorage.getItem('kisanrakshak-theme');
    return stored === 'light' || (!stored && window.matchMedia('(prefers-color-scheme: light)').matches);
  });
  const [activeTab, setActiveTab] = useState<string>('dashboard');

  const [historicalDate, setHistoricalDate] = useState<string | null>(null);
  const [historicalSnapshot, setHistoricalSnapshot] = useState<CDISnapshot | null>(null);
  const [snapshotList, setSnapshotList] = useState<{ snapshot_date: string }[]>([]);
  const [snapshotLoading, setSnapshotLoading] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    if (isLight) {
      root.classList.add('light');
    } else {
      root.classList.remove('light');
    }
    localStorage.setItem('kisanrakshak-theme', isLight ? 'light' : 'dark');
  }, [isLight]);

  const toggleTheme = useCallback(() => setIsLight((v) => !v), []);

  const { data: apiRankings } = useCDIRankings();
  const { data: apiAlerts } = useAlerts();
  const { cdi: districtCDI, loading: cdiLoading } = useDistrictCDI(selectedDistrict);
  const { history: districtHistory, loading: historyLoading } = useDistrictHistory(selectedDistrict);
  const { isConnected, lastMessage: wsMessage } = useWebSocket();
  const { notifications, sendNow, resend, pendingCount } = useNotifications(15000);

  const [rankings, setRankings] = useState<CDIRanking[]>(MOCK_RANKINGS);
  const [alerts, setAlerts] = useState<Alert[]>(MOCK_ALERTS);
  const [cdiResult, setCdiResult] = useState<CDIResult | null>(null);
  const [history, setHistory] = useState<CDIHistoryPoint[] | null>(null);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval>>();

  const effectiveRankings = historicalSnapshot?.rankings ?? rankings;
  const effectiveAlerts = historicalSnapshot?.alerts ?? alerts;

  useEffect(() => {
    if (apiRankings && apiRankings.length > 0) setRankings(apiRankings);
  }, [apiRankings]);

  useEffect(() => {
    if (apiAlerts && apiAlerts.length > 0) setAlerts(apiAlerts);
  }, [apiAlerts]);

  useEffect(() => {
    if (districtCDI) setCdiResult(districtCDI);
    else if (selectedDistrict && !historicalDate) setCdiResult(generateMockCDI(selectedDistrict));
    else if (!selectedDistrict) setCdiResult(null);
  }, [districtCDI, selectedDistrict, historicalDate]);

  useEffect(() => {
    if (districtHistory && districtHistory.length > 0) setHistory(districtHistory);
    else if (selectedDistrict && !historicalDate) setHistory(generateMockHistory(selectedDistrict));
    else if (!selectedDistrict) setHistory(null);
  }, [districtHistory, selectedDistrict, historicalDate]);

  const updateTimestamp = useCallback(() => {
    setLastUpdated(getLastUpdated(rankings));
  }, [rankings]);

  useEffect(() => {
    updateTimestamp();
    if (!timerRef.current) {
      timerRef.current = setInterval(updateTimestamp, 30000);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [updateTimestamp]);

  useEffect(() => {
    if (wsMessage && typeof wsMessage === 'object' && wsMessage !== null) {
      const msg = wsMessage as { type?: string };
      if (msg.type === 'alert' || msg.type === 'update') {
        updateTimestamp();
      }
    }
  }, [wsMessage, updateTimestamp]);

  useEffect(() => {
    if (activeTab === 'history') {
      setSnapshotLoading(true);
      fetchSnapshots().then(async (data) => {
        if (data.length === 0) {
          try {
            const created = await generateSnapshot();
            if (created) {
              const fresh = await fetchSnapshots();
              setSnapshotList(fresh);
              setSnapshotLoading(false);
              return;
            }
          } catch {}
        }
        setSnapshotList(data);
        setSnapshotLoading(false);
      });
    }
  }, [activeTab]);

  const handleDistrictSelect = (districtId: string) => {
    setSelectedDistrict(districtId === selectedDistrict ? null : districtId);
  };

  const handleHistorySelect = async (date: string) => {
    setHistoricalDate(date);
    const data = await fetchSnapshot(date);
    if (data) {
      setHistoricalSnapshot(data);
      setActiveTab('dashboard');
    }
  };

  const handleBackToLive = () => {
    setHistoricalDate(null);
    setHistoricalSnapshot(null);
  };

  const handleSendNotification = async (districtId: string) => {
    const result = await sendNow(districtId);
    return result;
  };

  const handleResendNotification = async (id: string) => {
    await resend(id);
  };

  const renderDashboard = () => (
    <main className="flex-1 flex gap-3 p-3 overflow-hidden">
      <div className="w-[70%] rounded overflow-hidden border border-slate-800">
        <MapView
          rankings={effectiveRankings}
          selectedDistrict={selectedDistrict}
          onDistrictSelect={handleDistrictSelect}
        />
      </div>
      <div className="w-[30%] flex flex-col gap-3 overflow-y-auto">
        <AlertPanel alerts={effectiveAlerts} />
        {selectedDistrict && (
          <>
            <DistrictDetail cdi={cdiResult} loading={cdiLoading} />
            <TrendChart data={history} loading={historyLoading} compact />
          </>
        )}
      </div>
    </main>
  );

  const renderNotifications = () => (
    <main className="flex-1 flex gap-3 p-3 overflow-hidden">
      <div className="w-[60%]">
        <NotificationPanel
          notifications={notifications}
          loading={false}
          onResend={handleResendNotification}
        />
      </div>
      <div className="w-[40%] overflow-y-auto">
        <div className="bg-slate-900 border border-slate-700 rounded p-4">
          <h2 className="text-sm font-bold font-mono text-slate-200 mb-3">SEND NOTIFICATION</h2>
          <p className="text-xs text-slate-400 font-mono mb-3">
            Generate and dispatch a distress report PDF to the registered authorities for any district.
          </p>
          <div className="space-y-2">
            {MOCK_RANKINGS.filter((r) => r.cdi_score >= 50).map((r) => (
              <div key={r.district_id} className="flex items-center justify-between bg-slate-800/50 border border-slate-700 rounded px-3 py-2">
                <div className="flex items-center gap-2">
                  <span className={`w-2 h-2 rounded-full ${
                    r.alert_level === 'critical' ? 'bg-alert-critical' : 'bg-alert-high'
                  }`} />
                  <span className="text-xs font-mono text-slate-300">{r.district_name}</span>
                  <span className={`text-xs font-mono tabular-nums ${
                    r.alert_level === 'critical' ? 'text-red-400' : 'text-orange-400'
                  }`}>{r.cdi_score.toFixed(1)}</span>
                </div>
                <button
                  onClick={() => handleSendNotification(r.district_id)}
                  className="text-[10px] bg-alert-critical text-white font-bold font-mono px-2 py-1 rounded hover:opacity-90 transition-opacity"
                >
                  Send Report
                </button>
              </div>
            ))}
          </div>
        </div>
        <div className="bg-slate-900 border border-slate-700 rounded p-4 mt-3">
          <h2 className="text-sm font-bold font-mono text-slate-200 mb-3">AUTHORITIES</h2>
          <p className="text-xs text-slate-400 font-mono">
            Notifications are sent to registered District Collectors, Chief Agriculture Officers, and DMHP Psychiatrists for each district.
          </p>
        </div>
      </div>
    </main>
  );

  const renderHistory = () => (
    <main className="flex-1 flex gap-3 p-3 overflow-hidden">
      <div className="w-[35%]">
        <HistoryView
          snapshots={snapshotList}
          onSelectDate={handleHistorySelect}
          onBackToLive={handleBackToLive}
          historicalSnapshot={historicalSnapshot}
          viewingHistorical={historicalDate !== null}
          loading={snapshotLoading}
        />
      </div>
      <div className="w-[65%] flex flex-col gap-3 overflow-y-auto">
        {historicalDate ? (
          <>
            <div className="bg-slate-900 border border-slate-700 rounded p-4">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-bold font-mono text-slate-200">
                  SNAPSHOT — {new Date(historicalDate).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
                </h2>
                <span className="text-[10px] text-slate-500 font-mono">
                  {historicalSnapshot?.rankings.length ?? 0} districts
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {historicalSnapshot?.rankings.slice(0, 10).map((r) => (
                  <div
                    key={r.district_id}
                    className={`rounded p-2 text-center border ${
                      r.alert_level === 'critical' ? 'bg-red-900/20 border-red-800' :
                      r.alert_level === 'high' ? 'bg-orange-900/20 border-orange-800' :
                      r.alert_level === 'medium' ? 'bg-yellow-900/20 border-yellow-800' :
                      'bg-green-900/20 border-green-800'
                    }`}
                  >
                    <div className="text-[10px] font-mono text-slate-400 truncate">{r.district_name}</div>
                    <div className={`text-sm font-bold font-mono tabular-nums ${
                      r.alert_level === 'critical' ? 'text-red-400' :
                      r.alert_level === 'high' ? 'text-orange-400' :
                      r.alert_level === 'medium' ? 'text-yellow-400' : 'text-green-400'
                    }`}>{r.cdi_score.toFixed(1)}</div>
                    <div className="text-[9px] font-mono text-slate-500">{r.alert_level}</div>
                  </div>
                ))}
              </div>
            </div>
            <div className="bg-slate-900 border border-slate-700 rounded p-4">
              <h2 className="text-xs font-bold font-mono text-slate-400 uppercase tracking-wider mb-2">Alerts at this time</h2>
              {historicalSnapshot?.alerts && historicalSnapshot.alerts.length > 0 ? (
                <div className="space-y-1">
                  {historicalSnapshot.alerts.map((a) => (
                    <div key={a.id} className="flex items-center gap-2 text-xs font-mono text-slate-300">
                      <span className={`w-1.5 h-1.5 rounded-full ${
                        a.alert_level === 'critical' ? 'bg-alert-critical' :
                        a.alert_level === 'high' ? 'bg-alert-high' : 'bg-alert-medium'
                      }`} />
                      <span>{a.district_name}</span>
                      <span className="tabular-nums text-slate-400">CDI {a.cdi_score.toFixed(1)}</span>
                      <span className="text-[10px] text-slate-500">{a.alert_level}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-500 font-mono">No active alerts at this time</p>
              )}
            </div>
          </>
        ) : (
          <div className="bg-slate-900 border border-slate-700 rounded p-6 flex items-center justify-center h-full">
            <div className="text-center">
              <p className="text-slate-500 text-sm font-mono mb-2">Select a date to view historical dashboard state</p>
              <p className="text-slate-600 text-xs font-mono">Snapshots are captured daily at midnight</p>
            </div>
          </div>
        )}
      </div>
    </main>
  );

  return (
    <div className="h-screen flex flex-col bg-slate-950 text-slate-100 font-mono">
      <Header lastUpdated={lastUpdated} wsConnected={isConnected} isLight={isLight} onToggleTheme={toggleTheme} />
      <TabBar activeTab={activeTab} onTabChange={setActiveTab} notificationCount={pendingCount} />

      {historicalDate && activeTab !== 'history' && (
        <div className="px-3 pt-2">
          <SnapshotIndicator snapshotDate={historicalDate} onBackToLive={handleBackToLive} />
        </div>
      )}

      {activeTab === 'dashboard' && renderDashboard()}
      {activeTab === 'notifications' && renderNotifications()}
      {activeTab === 'history' && renderHistory()}

      <Footer />
    </div>
  );
}
