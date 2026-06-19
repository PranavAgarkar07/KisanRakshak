import { useState, useEffect, useCallback, useRef } from 'react';
import * as api from '../api/client';

function usePolling<T>(
  fetchFn: () => Promise<T>,
  interval: number,
  deps: unknown[] = []
) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const mountedRef = useRef(true);

  const load = useCallback(async () => {
    try {
      const result = await fetchFn();
      if (mountedRef.current) {
        setData(result);
        setError(null);
      }
    } catch {
      if (mountedRef.current) setError('Failed to fetch data');
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  }, deps);

  useEffect(() => {
    mountedRef.current = true;
    load();
    const id = setInterval(load, interval);
    return () => {
      mountedRef.current = false;
      clearInterval(id);
    };
  }, [load, interval]);

  return { data, loading, error };
}

export function useCDIRankings() {
  return usePolling(() => api.fetchRankings(), 30000);
}

export function useDistrictCDI(id: string | null) {
  const fn = useCallback(() => (id ? api.fetchDistrictCDI(id) : Promise.resolve(null)), [id]);
  const { data, loading, error } = usePolling(fn, 60000, [id]);
  return { cdi: data, loading, error };
}

export function useDistrictHistory(id: string | null) {
  const [data, setData] = useState<Awaited<ReturnType<typeof api.fetchDistrictHistory>> | null>(null);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    if (!id) { setData(null); return; }
    setLoading(true);
    api.fetchDistrictHistory(id).then(setData).finally(() => setLoading(false));
  }, [id]);
  return { history: data, loading };
}

export function useAlerts() {
  return usePolling(() => api.fetchAlerts(), 15000);
}


