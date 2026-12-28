'use client';
import { askUntilAnswered, errorText, isSlow, watchSlow, type JobStatus, type MessageKey, type PersonView } from '@pointme/shared';
import Link from 'next/link';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode, type RefObject } from 'react';
import { api, RequestError } from '@/lib/api';
import { useT } from '@/lib/i18n';
import { Icon } from './icon';

/** Always on a bar, in the colours of the bar. */
export function Logo({ small = false }: { /** Without the name on a phone, where the search box needs the room. */ small?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <svg viewBox="8 5 48 58" className="h-9 w-auto" aria-hidden="true"><path fillRule="evenodd" d="M12 27A20 20 0 1 1 26.5 46.24L15.6 60.1C14.4 61.6 12 60.8 12 58.9ZM32 17.5A9.5 9.5 0 1 0 32 36.5A9.5 9.5 0 1 0 32 17.5Z" className="fill-bar-logo" /><circle cx="32" cy="27" r="4.500" fill="#FF6A3D" /></svg>
      <span className={`font-display text-xl font-bold tracking-tight text-on-bar ${small ? 'max-sm:hidden' : ''}`}>PointMe</span>
    </span>
  );
}

/**
 * On a slow phone a form is on the screen before its code has arrived. This keeps what was typed in that moment,
 * and answers true once the form works, so its button can wait.
 */
export function useEarlyForm(form: RefObject<HTMLFormElement | null>, keep: Record<string, (value: string) => void>): boolean {
  const [ready, setReady] = useState(false);
  const fields = useRef(keep);
  useLayoutEffect(() => {
    for (const [name, set] of Object.entries(fields.current)) { const field = form.current?.elements.namedItem(name); if (field && 'value' in field && field.value) set(String(field.value)); }
    setReady(true);
  }, [form]);
  return ready;
}

/** Loads data, exposes reload, and optionally polls while the tab is visible. Old data stays on screen when a reload fails. */
export function useApi<T>(path: string | null, pollMs = 0) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const reload = useCallback(async () => {
    if (!path) return;
    try { setData(await api<T>('GET', path)); setError(null); } catch (e) { setError(e instanceof RequestError ? e.code : 'UNKNOWN'); }
  }, [path]);
  useEffect(() => {
    void reload();
    const again = () => { if (!document.hidden) void reload(); };
    window.addEventListener('online', again);
    const id = pollMs ? setInterval(again, pollMs) : undefined;
    return () => { clearInterval(id); window.removeEventListener('online', again); };
  }, [reload, pollMs]);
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

export const Notice = ({ children, tone = 'error' }: { children: ReactNode; tone?: 'error' | 'info' }) => <p role={tone === 'error' ? 'alert' : 'status'} className={`rounded-xl px-4 py-3 text-sm font-medium ${tone === 'error' ? 'bg-urgent-soft text-urgent' : 'bg-info-soft text-info'}`}>{children}</p>;
export function ErrorNote({ code }: { code: string | null }) { const { locale } = useT(); return code ? <Notice>{errorText(locale, code)}</Notice> : null; }

/** What to show while there is no data yet: a placeholder, or an error with a retry. `WakingNote` explains a slow server. */
export function Waiting({ error, retry }: { error: string | null; retry: () => Promise<void> }) {
  const { t } = useT();
  if (error) return <div className="grid gap-3"><ErrorNote code={error} /><button className="btn btn-line justify-self-start" onClick={() => void retry()}>{t('retry')}</button></div>;
  return <div className="grid gap-3" role="status"><span className="sr-only">{t('loading')}</span>{[0, 1, 2].map((i) => <div key={i} className="h-24 animate-pulse rounded-2xl bg-line" />)}</div>;
}

/** Shown over any page while a request takes long. Quiet requests, such as those of the public pages, never show it. */
export function WakingNote() {
  const { t } = useT();
  const slow = useSyncExternalStore(watchSlow, isSlow, () => false);
  return <div role="status" className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex justify-center px-5 md:bottom-5">{slow && <p className="rounded-2xl bg-ink px-5 py-3 text-center text-sm font-medium text-surface shadow-lg">{t('waking')}</p>}</div>;
}

const watchOnline = (cb: () => void) => { window.addEventListener('online', cb); window.addEventListener('offline', cb); return () => { window.removeEventListener('online', cb); window.removeEventListener('offline', cb); }; };
export function OfflineBar() {
  const { t } = useT();
  const online = useSyncExternalStore(watchOnline, () => navigator.onLine, () => true);
  return online ? null : <p role="status" className="bg-ink px-5 py-3 text-center text-sm font-medium text-surface">{t('offline')}</p>;
}
/** Drawn with the page, so nothing moves when the server answers. A site with real payments sets NEXT_PUBLIC_LIVE=true. */
export function SandboxBar() {
  const { t } = useT();
  const [on, setOn] = useState(process.env.NEXT_PUBLIC_LIVE !== 'true');
  useEffect(() => askUntilAnswered(() => api<{ sandbox: boolean }>('GET', '/site', undefined, { quiet: true }), (s) => setOn(s.sandbox)), []);
  return on ? <p className="bg-info-soft px-5 py-2 text-center text-sm font-medium text-info">{t('sandbox')}</p> : null;
}

const LEVEL: Record<PersonView['trustLevel'], MessageKey> = { new: 'levelNew', trusted: 'levelTrusted', pro: 'levelPro', master: 'levelMaster' };
export const levelKey = (l: PersonView['trustLevel']) => LEVEL[l];
export const STATUS: Record<JobStatus, MessageKey> = { open: 'statusOpen', matched: 'statusMatched', completed: 'statusCompleted', cancelled: 'statusCancelled', expired: 'statusExpired', disputed: 'statusDisputed' };

/** A person's photo, or the first letter of their name. */
export function Face({ id, name, photo, big = false }: { id: string; name: string; photo?: string | null; big?: boolean }) {
  const size = big ? 'size-24 text-4xl' : 'size-12 text-lg';
  // eslint-disable-next-line @next/next/no-img-element -- private images behind sign-in cannot go through the public image optimiser
  if (photo) return <img src={`/api/people/${id}/photo/${photo}`} alt="" width={big ? 96 : 48} height={big ? 96 : 48} className={`${size} shrink-0 rounded-full bg-background object-cover`} />;
  return <span className={`${size} grid shrink-0 place-items-center rounded-full bg-action font-display font-bold text-on-action`} aria-hidden="true">{name.slice(0, 1)}</span>;
}

/** Paid for, and it says so. Gold is used for nothing else, so nobody takes it for the ID check or a level. */
export function GoldBadge() { const { t } = useT(); return <span className="inline-flex items-center gap-1 rounded-full bg-gold px-2 py-0.5 text-xs font-bold text-on-gold" title={t('goldMeans')}><Icon name="gem" size={14} />{t('goldMember')}</span>; }

export function Person({ p, link = false }: { p: PersonView; link?: boolean }) {
  const { t } = useT();
  return (
    <div className="flex items-center gap-3">
      <Face id={p.id} name={p.name} photo={p.photo} />
      <div className="min-w-0">
        <p className="truncate font-semibold">{link ? <Link href={`/app/people/${p.id}`} className="inline-block py-2 underline decoration-line underline-offset-4 hover:decoration-accent">{p.name}</Link> : p.name}</p>
        <p className="flex flex-wrap gap-x-3 text-sm text-quiet">
          <span className="inline-flex items-center gap-1">{p.ratingCount > 0 && <Icon name="starFill" size={14} className="text-accent" />}{p.ratingCount ? t('rating', { avg: p.ratingAvg, n: p.ratingCount }) : t('newHere')}</span>
          {p.trustLevel !== 'new' && <span>{t(LEVEL[p.trustLevel])}</span>}
          {p.idVerified && <span className="inline-flex items-center gap-1 font-semibold text-accent"><Icon name="shieldFill" size={16} />{t('idChecked')}</span>}
          {p.gold && <GoldBadge />}
        </p>
      </div>
    </div>
  );
}

export function PriceStepper({ value, onChange, label }: { value: number; onChange: (n: number) => void; label: string }) {
  const step = (by: number) => onChange(Math.min(2_000_000, Math.max(1000, Math.round((value + by) / 500) * 500)));
  const round = 'grid size-14 shrink-0 cursor-pointer place-items-center rounded-full border border-edge bg-surface font-display text-2xl font-bold hover:bg-background';
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl bg-background p-3">
      <button type="button" className={round} aria-label={`${label}: -500`} onClick={() => step(-500)}><Icon name="minus" /></button>
      <label className="grid min-w-0 text-center"><span className="sr-only">{label}</span><span className="text-sm text-quiet" aria-hidden="true">RWF</span>
        <input className="w-full min-w-0 rounded-xl bg-transparent text-center font-display text-4xl font-bold" inputMode="numeric" pattern="[0-9]*" value={value || ''} onChange={(e) => onChange(Math.min(2_000_000, Number(e.target.value.replace(/\D/g, ''))))} required /></label>
      <button type="button" className={round} aria-label={`${label}: +500`} onClick={() => step(500)}><Icon name="plus" /></button>
    </div>
  );
}

export function PhotoStrip({ jobId, photos }: { jobId: string; photos: string[] }) {
  const { t } = useT();
  // eslint-disable-next-line @next/next/no-img-element -- private images behind sign-in cannot go through the public image optimiser
  return photos.length ? <ul className="flex gap-3 overflow-x-auto">{photos.map((id, i) => <li key={id}><a href={`/api/jobs/${jobId}/photos/${id}`} target="_blank" rel="noreferrer"><img src={`/api/jobs/${jobId}/photos/${id}`} alt={`${t('photos')} ${i + 1}`} loading="lazy" width={160} height={120} className="h-30 w-40 rounded-xl bg-background object-cover" /></a></li>)}</ul> : null;
}

/** Pim, the pin. Appears only while waiting, on finishing, and on empty screens. */
export function Pim({ mood = 'calm' }: { mood?: 'calm' | 'happy' }) {
  return (
    <svg viewBox="0 0 96 112" className="mx-auto h-28 w-auto" aria-hidden="true">
      <path d="M48 6a38 38 0 0 1 38 38c0 26-30 50-36 60a2.500 2.500 0 0 1-4 0C40 94 10 70 10 44A38 38 0 0 1 48 6Z" fill="#0B3B2E" /><circle cx="48" cy="44" r="25" fill="#fff" />
      {mood === 'happy' ? <path d="M34 42q4-6 8 0M54 42q4-6 8 0" stroke="#0E1B17" strokeWidth="3.500" fill="none" strokeLinecap="round" /> : <><circle cx="39" cy="41" r="3.500" fill="#0E1B17" /><circle cx="57" cy="41" r="3.500" fill="#0E1B17" /></>}
      <path d={mood === 'happy' ? 'M37 50q11 14 22 0Z' : 'M40 53q8 5 16 0'} stroke="#0E1B17" strokeWidth="3" fill={mood === 'happy' ? '#FF6A3D' : 'none'} strokeLinecap="round" strokeLinejoin="round" />
      <path d="M20 26a30 30 0 0 1 56 0Z" fill="#D8F24A" /><rect x="15" y="24" width="66" height="7" rx="3.500" fill="#D8F24A" />
    </svg>
  );
}
export const Empty = ({ title, children }: { title: string; children: ReactNode }) => <div className="card grid justify-items-center gap-3 py-10 text-center"><Pim /><p className="font-display text-2xl font-bold">{title}</p><div className="max-w-sm text-quiet">{children}</div></div>;
