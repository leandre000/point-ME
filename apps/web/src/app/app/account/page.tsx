'use client';
import type { MeView } from '@pointme/shared';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/icon';
import { WaysIn } from '@/components/sign-in';
import { ErrorNote, Notice, useAction } from '@/components/ui';
import { api, RequestError } from '@/lib/api';
import { useT } from '@/lib/i18n';
import { useMe } from '@/lib/me';

export default function Account() {
  const { t } = useT();
  const { me, setMe, reload } = useMe();
  const { busy, error, run } = useAction();
  const [name, setName] = useState(me.name);
  const [email, setEmail] = useState(me.email ?? '');
  const [number, setNumber] = useState(me.contactPhone ?? '');
  const [saved, setSaved] = useState(false);
  // Back from Google's page: finish connecting it, then clean the address bar.
  const [wayError, setWayError] = useState<string | null>(null);
  const handled = useRef(false);
  useEffect(() => {
    const q = new URLSearchParams(location.search); const code = q.get('google');
    if (handled.current || (!code && !q.get('error'))) return;
    handled.current = true; history.replaceState(null, '', location.pathname);
    if (code) void api('POST', '/me/google', { code }).then(reload).catch((e: unknown) => setWayError(e instanceof RequestError ? e.code : 'UNKNOWN')); else setWayError(q.get('error'));
  }, [reload]);
  const leave = () => run(async () => { await api('POST', '/auth/logout'); location.assign('/'); });
  const download = () => run(async () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(await api('GET', '/me/export'), null, 2)], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = 'pointme-my-data.json'; a.click(); URL.revokeObjectURL(url);
  });
  const remove = () => { if (confirm(t('confirmDelete'))) void run(async () => { await api('DELETE', '/me'); await api('POST', '/auth/logout').catch(() => undefined); location.assign('/'); }); };
  return (
    <div className="mx-auto grid max-w-xl gap-6"><h1 className="text-4xl">{t('account')}</h1>
      <form className="card grid gap-4" onSubmit={(e) => { e.preventDefault(); setSaved(false); void run(async () => { setMe(await api<MeView>('PATCH', '/me', { name, ...(email ? { email } : {}), ...(number ? { contactPhone: number } : {}) })); setSaved(true); }); }}>
        <label className="grid gap-2 font-medium">{t('yourName')}<input className="field" value={name} onChange={(e) => setName(e.target.value)} minLength={2} maxLength={60} autoComplete="name" required /></label>
        <label className="grid gap-2 font-medium">{t('contactNumber')}<input className="field" type="tel" value={number} onChange={(e) => setNumber(e.target.value)} autoComplete="tel" placeholder="078 000 0000" required={Boolean(me.contactPhone)} aria-describedby="contact-hint" /><span id="contact-hint" className="text-sm font-normal text-slate">{t('askContactHint')}</span></label>
        <label className="grid gap-2 font-medium"><span>{t('email')} <span className="font-normal text-slate">({t('optional')})</span></span><input className="field" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></label>
        <ErrorNote code={error} />{saved && <Notice tone="info">{t('saved')}</Notice>}<button className="btn btn-main" disabled={busy}>{t('save')}</button>
      </form>
      <WaysIn error={wayError} />
      <div className="grid gap-3"><Link href="/app/work/profile" className="btn btn-line">{t(me.worker ? 'editWorker' : 'offerSkills')}</Link>{me.worker && <Link href="/plan" className="btn btn-line">{t('plan')}</Link>}<button className="btn btn-line" disabled={busy} onClick={() => void download()}><Icon name="download" />{t('exportData')}</button><button className="btn btn-line" disabled={busy} onClick={() => void leave()}><Icon name="signOut" />{t('signOut')}</button><button className="btn btn-line text-signal-ink" disabled={busy} onClick={remove}><Icon name="trash" />{t('deleteAccount')}</button></div>
      <nav className="flex flex-wrap gap-x-6 text-sm"><Link className="py-3 underline" href="/get">{t('getApp')}</Link><Link className="py-3 underline" href="/help">{t('help')}</Link><Link className="py-3 underline" href="/privacy">{t('privacy')}</Link><Link className="py-3 underline" href="/terms">{t('terms')}</Link></nav>
    </div>
  );
}
