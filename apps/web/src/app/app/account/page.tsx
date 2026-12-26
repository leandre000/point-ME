'use client';
import type { MeView } from '@pointme/shared';
import Link from 'next/link';
import { useState } from 'react';
import { Icon } from '@/components/icon';
import { ErrorNote, Notice, useAction } from '@/components/ui';
import { api } from '@/lib/api';
import { useT } from '@/lib/i18n';
import { useMe } from '@/lib/me';

export default function Account() {
  const { t } = useT();
  const { me, setMe } = useMe();
  const { busy, error, run } = useAction();
  const [name, setName] = useState(me.name);
  const [email, setEmail] = useState(me.email ?? '');
  const [saved, setSaved] = useState(false);
  const leave = () => run(async () => { await api('POST', '/auth/logout'); location.assign('/'); });
  const download = () => run(async () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(await api('GET', '/me/export'), null, 2)], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = 'pointme-my-data.json'; a.click(); URL.revokeObjectURL(url);
  });
  const remove = () => { if (confirm(t('confirmDelete'))) void run(async () => { await api('DELETE', '/me'); await api('POST', '/auth/logout').catch(() => undefined); location.assign('/'); }); };
  return (
    <div className="mx-auto grid max-w-xl gap-6"><h1 className="text-4xl">{t('account')}</h1>
      <form className="card grid gap-4" onSubmit={(e) => { e.preventDefault(); setSaved(false); void run(async () => { setMe(await api<MeView>('PATCH', '/me', { name, ...(email ? { email } : {}) })); setSaved(true); }); }}>
        <p className="text-slate">{me.phone}</p>
        <label className="grid gap-2 font-medium">{t('yourName')}<input className="field" value={name} onChange={(e) => setName(e.target.value)} minLength={2} maxLength={60} autoComplete="name" required /></label>
        <label className="grid gap-2 font-medium"><span>{t('email')} <span className="font-normal text-slate">({t('optional')})</span></span><input className="field" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></label>
        <ErrorNote code={error} />{saved && <Notice tone="info">{t('saved')}</Notice>}<button className="btn btn-main" disabled={busy}>{t('save')}</button>
      </form>
      <div className="grid gap-3"><Link href="/app/work/profile" className="btn btn-line">{t(me.worker ? 'editWorker' : 'offerSkills')}</Link>{me.worker && <Link href="/plan" className="btn btn-line">{t('plan')}</Link>}<button className="btn btn-line" disabled={busy} onClick={() => void download()}><Icon name="download" />{t('exportData')}</button><button className="btn btn-line" disabled={busy} onClick={() => void leave()}><Icon name="signOut" />{t('signOut')}</button><button className="btn btn-line text-signal-ink" disabled={busy} onClick={remove}><Icon name="trash" />{t('deleteAccount')}</button></div>
      <nav className="flex flex-wrap gap-x-6 text-sm"><Link className="py-3 underline" href="/get">{t('getApp')}</Link><Link className="py-3 underline" href="/help">{t('help')}</Link><Link className="py-3 underline" href="/privacy">{t('privacy')}</Link><Link className="py-3 underline" href="/terms">{t('terms')}</Link></nav>
    </div>
  );
}
