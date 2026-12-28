import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Keyboard } from 'react-native';
import { io } from 'socket.io-client';
import { api, API_URL, getAccess, refresh, RequestError } from './api';

export function useApi<T>(path: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const reload = useCallback(async () => { if (!path) return; try { setData(await api<T>('GET', path)); setError(null); } catch (e) { setError(e instanceof RequestError ? e.code : 'UNKNOWN'); } }, [path]);
  // The router can miss telling the first page after sign-in that it is in front, so a page also loads when it opens.
  const opened = useRef(0);
  useEffect(() => { opened.current = Date.now(); void reload(); }, [reload]);
  useFocusEffect(useCallback(() => { if (Date.now() - opened.current > 1000) void reload(); }, [reload]));
  return { data, setData, error, reload };
}
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const lock = useRef(false);
  const run = async (fn: () => Promise<unknown>) => {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError(null);
    try { await fn(); } catch (e) { setError(e instanceof RequestError ? e.code : 'UNKNOWN'); } finally { lock.current = false; setBusy(false); }
  };
  return { busy, error, setError, run };
}
/** Listens for server events. Every event only says "reload", so a missed one can never leave wrong data on screen. */
export function useLive(onChange: () => void, jobId?: string) {
  const cb = useRef(onChange);
  useEffect(() => { cb.current = onChange; }, [onChange]);
  useEffect(() => {
    const socket = io(API_URL, { auth: (send) => send({ token: getAccess() }), transports: ['websocket'] });
    socket.on('ready', () => { if (jobId) socket.emit('job:join', jobId); cb.current(); });
    for (const e of ['offer:new', 'job:update', 'message', 'alert']) socket.on(e, () => cb.current());
    // The server hangs up when the 15-minute pass has run out, and the library does not try again after that.
    let retry: ReturnType<typeof setTimeout> | undefined;
    const renew = () => { refresh().then((ok) => { if (ok && !gone) socket.connect(); }).catch(() => { if (!gone) retry = setTimeout(renew, 10_000); }); };
    let last = 0;
    let gone = false;
    socket.on('disconnect', (why) => { if (why !== 'io server disconnect') return; const wait = Date.now() - last < 30_000 ? 30_000 : 0; last = Date.now(); retry = setTimeout(renew, wait); });
    // Nothing arrives while the phone sleeps, so ask again as soon as the app is back in front.
    const front = AppState.addEventListener('change', (s) => { if (s === 'active') cb.current(); });
    return () => { gone = true; clearTimeout(retry); front.remove(); socket.off('disconnect'); socket.close(); };
  }, [jobId]);
}

/** True while the on-screen keyboard is open. */
export function useKeyboard(): boolean {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const on = Keyboard.addListener('keyboardDidShow', () => setOpen(true));
    const off = Keyboard.addListener('keyboardDidHide', () => setOpen(false));
    return () => { on.remove(); off.remove(); };
  }, []);
  return open;
}
