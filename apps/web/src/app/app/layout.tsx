'use client';
import type { MeView } from '@pointme/shared';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ErrorNote, Logo, OfflineBar, SandboxBar, useAction, useApi, Waiting } from '@/components/ui';
import { api } from '@/lib/api';
import { hasChosenLanguage, LanguagePicker, useT } from '@/lib/i18n';
import { MeContext } from '@/lib/me';

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { data: me, setData, error: loadError, reload } = useApi<MeView>('/me', 30_000);
  const { busy, error, run } = useAction();
  const { t, locale, setLocale } = useT();
  const [name, setName] = useState('');
  const path = usePathname();

  const saved = me?.name ? me.locale : null;
  useEffect(() => {
    if (!saved || saved === locale) return;
    // A language picked on this device wins. Otherwise the account's language applies.
    if (hasChosenLanguage()) void api('PATCH', '/me', { locale }).then(reload).catch(() => undefined); else setLocale(saved);
  }, [saved, locale, setLocale, reload]);

  const links = [['/app', t('yourJobs')], ['/app/work', t('jobsNear')], ['/app/alerts', t('alerts')], ['/app/account', t('account')]] as const;
  return (
    <MeContext value={me ? { me, setMe: setData, reload } : null}>
      <div className="min-h-dvh bg-mist">
        <OfflineBar /><SandboxBar />
        <header className="border-b border-line bg-white">
          <div className="mx-auto flex max-w-4xl items-center justify-between px-5 py-3"><Link href="/app" aria-label={t('home')}><Logo /></Link><LanguagePicker /></div>
          {me?.name && <nav className="mx-auto flex max-w-4xl gap-1 overflow-x-auto px-3" aria-label="PointMe">
            {links.map(([href, label]) => { const here = path === href; return <Link key={href} href={href} aria-current={here ? 'page' : undefined} className={`flex min-h-12 shrink-0 items-center gap-2 border-b-4 px-3 text-sm font-semibold ${here ? 'border-pine text-pine' : 'border-transparent text-slate hover:text-ink'}`}>{label}{href === '/app/alerts' && me.unreadAlerts > 0 && <span className="rounded-full bg-signal-ink px-2 text-xs text-white">{me.unreadAlerts}</span>}</Link>; })}
            {me.isAdmin && <Link href="/admin" className="flex min-h-12 shrink-0 items-center px-3 text-sm font-semibold text-slate">Admin</Link>}
          </nav>}
        </header>
        <main className="mx-auto max-w-4xl px-5 py-8">
          {!me ? <Waiting error={loadError} retry={reload} /> : !me.name
            ? <form className="card mx-auto grid max-w-sm gap-4" onSubmit={(e) => { e.preventDefault(); void run(async () => setData(await api<MeView>('PATCH', '/me', { name, locale }))); }}>
              <h1 className="text-3xl">{t('askName')}</h1>
              <label className="grid gap-2 font-medium">{t('yourName')}<input className="field" value={name} onChange={(e) => setName(e.target.value)} minLength={2} maxLength={60} autoComplete="name" required /></label>
              <ErrorNote code={error} /><button className="btn btn-main" disabled={busy}>{t('continue')}</button>
            </form>
            : children}
        </main>
      </div>
    </MeContext>
  );
}
