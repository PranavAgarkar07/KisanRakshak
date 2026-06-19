import { useState, useEffect, useCallback, useRef } from 'react';
import { fetchNotifications, generateNotification, resendNotification } from '../api/client';
import type { Notification } from '../types';

interface UseNotificationsResult {
  notifications: Notification[];
  loading: boolean;
  error: string | null;
  sendNow: (districtId: string) => Promise<Notification | null>;
  resend: (id: string) => Promise<Notification | null>;
  refresh: () => void;
  pendingCount: number;
  failedCount: number;
}

export function useNotifications(pollInterval = 15000): UseNotificationsResult {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval>>();

  const load = useCallback(async () => {
    try {
      const data = await fetchNotifications();
      setNotifications(data);
      setError(null);
    } catch {
      setError('Failed to load notifications');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    timerRef.current = setInterval(load, pollInterval);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [load, pollInterval]);

  const sendNow = useCallback(async (districtId: string) => {
    const result = await generateNotification(districtId);
    if (result) {
      setNotifications((prev) => [result, ...prev]);
    }
    return result;
  }, []);

  const resend = useCallback(async (id: string) => {
    const result = await resendNotification(id);
    if (result) {
      setNotifications((prev) => prev.map((n) => (n.id === id ? result : n)));
    }
    return result;
  }, []);

  const pendingCount = notifications.filter((n) => n.status === 'pending' || n.status === 'sending').length;
  const failedCount = notifications.filter((n) => n.status === 'failed').length;

  return { notifications, loading, error, sendNow, resend, refresh: load, pendingCount, failedCount };
}
