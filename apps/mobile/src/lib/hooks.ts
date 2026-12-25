import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { api, API_URL, getAccess, RequestError } from './api';

export function useApi<T>(path: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const reload = useCallback(async () => { if (!path) return; try { setData(await api<T>('GET', path)); setError(null); } catch (e) { setError((e as Error).message); } }, [path]);
  useFocusEffect(useCallback(() => { void reload(); }, [reload]));
  return { data, setData, error, reload };
}
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<RequestError | null>(null);
  const lock = useRef(false);
  const run = async (fn: () => Promise<unknown>) => {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError(null);
    try { await fn(); } catch (e) { setError(e instanceof RequestError ? e : new RequestError('UNKNOWN', 'Something went wrong. Try again.', 0)); } finally { lock.current = false; setBusy(false); }
  };
  return { busy, error, run };
}
/** Listens for server events. Every event only says "reload", so a missed one can never leave wrong data on screen. */
export function useLive(onChange: () => void, jobId?: string) {
  const cb = useRef(onChange);
  useEffect(() => { cb.current = onChange; }, [onChange]);
  useEffect(() => {
    const socket = io(API_URL, { auth: (send) => send({ token: getAccess() }), transports: ['websocket'] });
    socket.on('ready', () => { if (jobId) socket.emit('job:join', jobId); cb.current(); });
    for (const e of ['offer:new', 'job:update', 'message']) socket.on(e, () => cb.current());
    return () => { socket.close(); };
  }, [jobId]);
}
