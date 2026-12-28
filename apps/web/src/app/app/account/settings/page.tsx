'use client';
import { ALERT_TYPES, sessionsToShow, type AlertType, type BlockedView, type MessageKey, type MeView, type SessionView } from '@pointme/shared';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { AccountTitle } from '@/components/back';
import { Icon } from '@/components/icon';
import { WaysIn } from '@/components/sign-in';
import { THEME_NAME } from '@/components/theme-list';
import { ErrorNote, useAction, useApi, Waiting } from '@/components/ui';
import { api, RequestError } from '@/lib/api';
import { LanguagePicker, useT } from '@/lib/i18n';
import { useMe } from '@/lib/me';
import { useTheme } from '@/lib/theme';

export default function Settings() {
  const { t } = useT();
  const { reload } = useMe();
  const theme = useTheme();
  // Back from Google's page: finish connecting it, then clean the address bar.
  const [wayError, setWayError] = useState<string | null>(null);
  const handled = useRef(false);
  useEffect(() => {
    const q = new URLSearchParams(location.search); const code = q.get('google');
    if (handled.current || (!code && !q.get('error'))) return;
    handled.current = true; history.replaceState(null, '', location.pathname);
    if (code) void api('POST', '/me/google', { code }).then(reload).catch((e: unknown) => setWayError(e instanceof RequestError ? e.code : 'UNKNOWN')); else setWayError(q.get('error'));
  }, [reload]);
  return (
    <div className="mx-auto grid max-w-xl gap-6"><AccountTitle title="settings" />
      <section className="card grid gap-2"><h2 className="text-2xl">{t('accountPrefs')}</h2>
        <div className="flex min-h-14 flex-wrap items-center justify-between gap-3 border-b border-line pb-2"><span className="font-medium">{t('language')}</span><LanguagePicker /></div>
        <Link href="/app/account/settings/display" className="flex min-h-14 items-center gap-3 rounded-lg hover:bg-background"><span className="min-w-0 grow font-medium">{t('display')}</span><span className="text-sm text-quiet">{t(THEME_NAME[theme])}</span><Icon name="caret" size={18} className="text-quiet" /></Link></section>
      <Alerts />
      <WaysIn error={wayError} />
      <Devices />
      <Blocked />
      <section className="card grid gap-1"><h2 className="text-2xl">{t('about')}</h2><nav className="flex flex-wrap gap-x-6 text-sm" aria-label={t('about')}><Link className="py-3 underline" href="/get">{t('getApp')}</Link><Link className="py-3 underline" href="/help">{t('help')}</Link><Link className="py-3 underline" href="/privacy">{t('privacy')}</Link><Link className="py-3 underline" href="/terms">{t('terms')}</Link></nav></section>
    </div>
  );
}

const LABEL: Record<AlertType, MessageKey> = { jobs: 'alertsJobs', offers: 'alertsOffers', messages: 'alertsMessages', reminders: 'alertsReminders' };
function Alerts() {
  const { t } = useT();
  const { me, setMe } = useMe();
  const { busy, error, run } = useAction();
  const muted = me.mutedAlerts ?? [];
  const flip = (a: AlertType) => run(async () => setMe(await api<MeView>('PATCH', '/me', { mutedAlerts: muted.includes(a) ? muted.filter((x) => x !== a) : [...muted, a] })));
  return (
    <section className="card grid gap-2"><h2 className="text-2xl">{t('phoneAlerts')}</h2><p className="text-sm text-quiet">{t('phoneAlertsHint')}</p><ErrorNote code={error} />
      <ul className="divide-y divide-line">{ALERT_TYPES.map((a) => { const on = !muted.includes(a); return <li key={a}><button role="switch" aria-checked={on} disabled={busy} onClick={() => void flip(a)} className="flex min-h-14 w-full cursor-pointer items-center justify-between gap-4 text-left font-medium"><span className="min-w-0 break-words">{t(LABEL[a])}</span><span aria-hidden="true" className={`flex h-7 w-12 shrink-0 items-center rounded-full p-1 transition-colors ${on ? 'bg-accent' : 'bg-edge'}`}><span className={`size-5 rounded-full bg-surface transition-transform ${on ? 'translate-x-5' : ''}`} /></span></button></li>; })}</ul>
    </section>
  );
}

function Devices() {
  const { t, date } = useT();
  const { data, error: loadError, reload } = useApi<SessionView[]>('/me/sessions');
  const { busy, error, run } = useAction();
  const end = (id?: string) => run(async () => { await api('DELETE', id ? `/me/sessions/${id}` : '/me/sessions'); await reload(); });
  const [all, setAll] = useState(false);
  const others = data?.filter((s) => !s.current) ?? [];
  const shown = sessionsToShow(data ?? [], all);
  return (
    <section className="card grid gap-3"><h2 className="text-2xl">{t('devices')}</h2><p className="text-sm text-quiet">{t(data && !others.length ? 'onlyHere' : 'devicesHint')}</p>
      {data ? <ErrorNote code={error ?? loadError} /> : <Waiting error={loadError} retry={reload} />}
      <ul className="divide-y divide-line">{shown.map((s) => <li key={s.id} className="flex min-h-14 flex-wrap items-center justify-between gap-3 py-3"><span><span className="block font-medium">{s.device || t('unknownDevice')}</span><span className="block text-sm text-quiet">{s.current ? t('thisDevice') : t('lastUsed', { when: date(s.lastUsed) })}</span></span>{!s.current && <button className="btn btn-line" disabled={busy} onClick={() => void end(s.id)}>{t('signOut')}<span className="sr-only">: {s.device || t('unknownDevice')}</span></button>}</li>)}</ul>
      {data && shown.length < data.length && <button className="btn btn-line" onClick={() => setAll(true)}>{t('showAll', { n: data.length })}</button>}
      {others.length > 0 && <button className="btn btn-line text-urgent" disabled={busy} onClick={() => { if (confirm(t('confirmOthers'))) void end(); }}><Icon name="signOut" />{t('signOutOthers')}</button>}
    </section>
  );
}

function Blocked() {
  const { t } = useT();
  const { data, setData, error: loadError, reload } = useApi<BlockedView[]>('/me/blocked');
  const { busy, error, run } = useAction();
  return (
    <section className="card grid gap-3"><h2 className="text-2xl">{t('blockedPeople')}</h2>
      {data ? <ErrorNote code={error ?? loadError} /> : <Waiting error={loadError} retry={reload} />}
      {data?.length === 0 && <p className="text-sm text-quiet">{t('noBlocked')}</p>}
      <ul className="divide-y divide-line">{data?.map((p) => <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><span className="font-medium break-words">{p.name}</span><button className="btn btn-line" disabled={busy} onClick={() => void run(async () => { await api('DELETE', `/me/blocked/${p.id}`); setData(data.filter((x) => x.id !== p.id)); })}>{t('unblock', { name: p.name })}</button></li>)}</ul>
    </section>
  );
}
