import type { CDIRanking, CDIResult, CDIHistoryPoint, Alert, Notification, CDISnapshot, Authority } from '../types';

const BASE_URL = import.meta.env.VITE_API_URL || '/api';
const API = `${BASE_URL}/v1`;

async function fetchJson<T>(url: string, fallback: T): Promise<T> {
  try {
    const res = await fetch(url);
    if (!res.ok) return fallback;
    return await res.json();
  } catch {
    return fallback;
  }
}

async function postJson<T>(url: string, body: unknown, fallback: T): Promise<T> {
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!res.ok) return fallback;
    return await res.json();
  } catch {
    return fallback;
  }
}

export async function fetchRankings(): Promise<CDIRanking[]> {
  return fetchJson(`${API}/cdi/rankings`, []);
}

export async function fetchDistrictCDI(districtId: string): Promise<CDIResult | null> {
  return fetchJson(`${API}/cdi/${districtId}`, null);
}

export async function fetchDistrictHistory(districtId: string): Promise<CDIHistoryPoint[]> {
  return fetchJson(`${API}/cdi/history/${districtId}`, []);
}

export async function fetchAlerts(): Promise<Alert[]> {
  return fetchJson(`${API}/alerts`, []);
}

export async function fetchMetrics(districtId: string) {
  return fetchJson(`${API}/metrics/${districtId}`, { prices: [], weather: [], ndvi: null, groundwater: null });
}

export async function postPredict(districtId: string) {
  return postJson(`${API}/predict`, { district_id: districtId }, null);
}

export async function postRecompute() {
  return postJson(`${API}/recompute`, {}, null);
}

export async function fetchNotifications(): Promise<Notification[]> {
  return fetchJson(`${API}/notifications`, []);
}

export async function fetchNotificationDetail(id: string): Promise<Notification | null> {
  return fetchJson(`${API}/notifications/${id}`, null);
}

export async function generateNotification(districtId: string, force = false): Promise<Notification | null> {
  return postJson(`${API}/notifications/generate`, { district_id: districtId, force }, null);
}

export async function resendNotification(id: string): Promise<Notification | null> {
  return postJson(`${API}/notifications/${id}/resend`, {}, null);
}

export function getNotificationDownloadUrl(id: string): string {
  return `${API}/notifications/${id}/download`;
}

export async function fetchAuthorities(): Promise<Authority[]> {
  return fetchJson(`${API}/authorities`, []);
}

export async function registerAuthority(data: Omit<Authority, 'id'>): Promise<Authority | null> {
  return postJson(`${API}/authorities`, data, null);
}

export async function fetchSnapshots(): Promise<CDISnapshot[]> {
  return fetchJson(`${API}/snapshots`, []);
}

export async function fetchSnapshot(date: string): Promise<CDISnapshot | null> {
  return fetchJson(`${API}/snapshots/${date}`, null);
}

export async function generateSnapshot(): Promise<CDISnapshot | null> {
  return postJson(`${API}/snapshots/generate`, {}, null);
}
