'use client';
import type { PersonView } from '@pointme/shared';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { api, RequestError } from '@/lib/api';

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <svg viewBox="8 5 48 58" className="h-9 w-auto" aria-hidden="true"><path fillRule="evenodd" d="M12 27A20 20 0 1 1 26.5 46.24L15.6 60.1C14.4 61.6 12 60.8 12 58.9ZM32 17.5A9.5 9.5 0 1 0 32 36.5A9.5 9.5 0 1 0 32 17.5Z" fill={light ? '#D8F24A' : '#0B3B2E'} /><circle cx="32" cy="27" r="4.500" fill={light ? '#FFFFFF' : '#FF6A3D'} /></svg>
      <span className={`font-display text-xl font-bold tracking-tight ${light ? 'text-white' : 'text-pine'}`}>PointMe</span>
    </span>
  );
}

/** Loads data, exposes reload, and optionally polls while the tab is visible. */
export function useApi<T>(path: string | null, pollMs = 0) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const reload = useCallback(async () => {
    if (!path) return;
    try { setData(await api<T>('GET', path)); setError(null); } catch (e) { setError((e as Error).message); }
  }, [path]);
  useEffect(() => {
    void reload();
    if (!pollMs) return;
    const id = setInterval(() => { if (!document.hidden) void reload(); }, pollMs);
    return () => clearInterval(id);
  }, [reload, pollMs]);
  return { data, setData, error, reload };
}

export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<RequestError | null>(null);
  const lock = useRef(false);
  const run = async (fn: () => Promise<unknown>) => {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError(null);
    try { await fn(); } catch (e) { setError(e instanceof RequestError ? e : new RequestError('NETWORK', 'Check your connection and try again.', 0)); } finally { lock.current = false; setBusy(false); }
  };
  return { busy, error, run };
}

export const Notice = ({ children, tone = 'error' }: { children: ReactNode; tone?: 'error' | 'info' }) => <p role={tone === 'error' ? 'alert' : 'status'} className={`rounded-xl px-4 py-3 text-sm font-medium ${tone === 'error' ? 'bg-signal-soft text-signal-ink' : 'bg-sky text-sky-ink'}`}>{children}</p>;

export function Person({ p }: { p: PersonView }) {
  return (
    <div className="flex items-center gap-3">
      <span className="grid size-11 shrink-0 place-items-center rounded-full bg-pine font-display font-bold text-hivis" aria-hidden="true">{p.name.slice(0, 1)}</span>
      <div className="min-w-0">
        <p className="truncate font-semibold">{p.name}</p>
        <p className="text-sm text-slate">{p.ratingCount ? `${p.ratingAvg} from ${p.ratingCount} reviews, ${p.jobsCompleted} jobs` : 'New on PointMe'}{p.trustLevel !== 'new' && <span className="ml-2 capitalize">{p.trustLevel}</span>}{p.idVerified && <span className="ml-2 font-semibold text-moss">ID checked</span>}</p>
      </div>
    </div>
  );
}
