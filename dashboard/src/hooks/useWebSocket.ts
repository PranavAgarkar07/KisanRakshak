import { useState, useEffect, useRef, useCallback } from 'react';

const WS_URL = import.meta.env.VITE_WS_URL || 'ws://localhost:8080/ws/alerts';

interface UseWebSocketReturn {
  lastMessage: unknown | null;
  isConnected: boolean;
  connectionError: string | null;
}

export function useWebSocket(): UseWebSocketReturn {
  const [lastMessage, setLastMessage] = useState<unknown | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const retryCount = useRef(0);
  const maxRetryDelay = 30000;
  const mountedRef = useRef(true);
  const backendGone = useRef(false);

  const connect = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return;
    if (backendGone.current) return;

    const ws = new WebSocket(WS_URL);

    ws.onopen = () => {
      if (!mountedRef.current) { ws.close(); return; }
      setIsConnected(true);
      setConnectionError(null);
      retryCount.current = 0;
      backendGone.current = false;
    };

    ws.onmessage = (event) => {
      if (!mountedRef.current) return;
      try {
        const parsed = JSON.parse(event.data);
        setLastMessage(parsed);
      } catch {
        setLastMessage(event.data);
      }
    };

    ws.onerror = () => {
      if (!mountedRef.current) return;
      setConnectionError('WebSocket connection error');
    };

    ws.onclose = () => {
      if (!mountedRef.current) return;
      setIsConnected(false);
      wsRef.current = null;

      if (retryCount.current >= 3) {
        backendGone.current = true;
        setConnectionError('Backend unavailable');
        return;
      }

      const delay = Math.min(1000 * Math.pow(2, retryCount.current), maxRetryDelay);
      retryCount.current += 1;
      setTimeout(connect, delay);
    };

    wsRef.current = ws;
  }, []);

  useEffect(() => {
    mountedRef.current = true;

    fetch('/api/v1/cdi/rankings', { signal: AbortSignal.timeout(2000) })
      .then((r) => { if (r.ok) connect(); })
      .catch(() => {
        backendGone.current = true;
        setConnectionError('Backend unavailable');
      });

    return () => {
      mountedRef.current = false;
      wsRef.current?.close();
      wsRef.current = null;
    };
  }, [connect]);

  return { lastMessage, isConnected, connectionError };
}
