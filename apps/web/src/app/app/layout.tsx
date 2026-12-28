'use client';
import { isStaff, type IconName, type MeView } from '@pointme/shared';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { AskPim } from '@/components/help/ask-pim';
import { AboutMe, MyProgress } from '@/components/sides';
import { Icon } from '@/components/icon';
import { ErrorNote, Logo, OfflineBar, Pim, SandboxBar, useAction, useApi, Waiting, WakingNote } from '@/components/ui';
import { api } from '@/lib/api';
import { hasChosenLanguage, LanguagePicker, useT } from '@/lib/i18n';
import { MeContext } from '@/lib/me';
import { useWide } from '@/lib/wide';

/** Pages to look around on. A form or a single job keeps the whole width and the whole attention. */
const THREE = ['/app', '/app/work', '/app/alerts', '/app/find', '/app/account'];

/** What staff keep here: their own account and alerts, and a job agreed before they joined the staff. */
const STAFF_TOO = ['/app/account', '/app/alerts', '/app/jobs/'];

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { data: me, setData, error: loadError, reload } = useApi<MeView>('/me', 30_000);
  const { busy, error, run } = useAction();
  const { t, locale, setLocale } = useT();
  const [name, setName] = useState('');
  const [joined, setJoined] = useState(false);
  const path = usePathname();
  const router = useRouter();
  const staff = isStaff(me);
  const elsewhere = staff && Boolean(me?.name) && !STAFF_TOO.some((p) => path.startsWith(p));
  useEffect(() => { if (elsewhere) router.replace('/admin'); }, [elsewhere, router]);
  const wide = useWide() && !staff && THREE.includes(path) && Boolean(me?.name) && !joined;
  const width = wide ? 'max-w-7xl' : 'max-w-4xl';

  const saved = me?.name ? me.locale : null;
  useEffect(() => {
    if (!saved || saved === locale) return;
    // A language picked on this device wins. Otherwise the account's language applies.
    if (hasChosenLanguage()) void api('PATCH', '/me', { locale }).then(reload).catch(() => undefined); else setLocale(saved);
  }, [saved, locale, setLocale, reload]);

  const links: Array<[string, string, IconName, IconName]> = staff ? [['/admin', t('staffHome'), 'home', 'homeFill'], ['/app/alerts', t('alerts'), 'bell', 'bellFill'], ['/app/account', t('account'), 'user', 'userFill']] : [['/app', t('yourJobs'), 'home', 'homeFill'], ['/app/work', t('jobsNear'), 'work', 'workFill'], ['/app/alerts', t('alerts'), 'bell', 'bellFill'], ['/app/account', t('account'), 'user', 'userFill']];
  return (
    <MeContext value={me ? { me, setMe: setData, reload } : null}>
      <div className="min-h-dvh bg-background">
        <OfflineBar /><SandboxBar /><WakingNote />
        <header className="border-b border-on-bar/12 bg-bar text-on-bar">
          <div className={`mx-auto flex ${width} flex-wrap items-center justify-between gap-2 px-5 py-3`}><Link href={staff ? '/admin' : '/app'} aria-label={t('home')}><Logo /></Link><div className="flex min-w-0 max-w-full items-center gap-2"><LanguagePicker light /></div></div>
          {me?.name && <nav className={`mx-auto flex ${width} gap-1 overflow-x-auto px-3`} aria-label="PointMe">
            {links.map(([href, label, icon, active]) => { const here = href === '/app/account' ? path.startsWith(href) : path === href; return <Link key={href} href={href} aria-current={here ? 'page' : undefined} className={`relative flex min-h-14 flex-1 flex-col items-center justify-center gap-1 border-b-4 px-1 py-1 text-center text-xs font-semibold sm:min-h-12 sm:flex-none sm:flex-row sm:gap-2 sm:px-3 sm:text-sm ${here ? 'border-bar-mark text-on-bar' : 'border-transparent text-bar-quiet hover:text-on-bar'}`}><Icon name={here ? active : icon} />{label}{href === '/app/alerts' && me.unreadAlerts > 0 && <span className="rounded-full bg-urgent px-1.5 text-xs text-surface max-sm:absolute max-sm:top-0.5 max-sm:left-[calc(50%+4px)]">{me.unreadAlerts}</span>}</Link>; })}
          </nav>}
        </header>
        <main className={`mx-auto ${width} px-5 py-8`}>
          {!me || elsewhere ? <Waiting error={loadError} retry={reload} /> : !me.name
            ? <form method="post" className="card mx-auto grid max-w-sm gap-4" onSubmit={(e) => { e.preventDefault(); void run(async () => { setData(await api<MeView>('PATCH', '/me', { name, locale })); setJoined(path === '/app'); }); }}>
              <h1 className="text-3xl">{t('askName')}</h1>
              <label className="grid gap-2 font-medium">{t('yourName')}<input className="field" value={name} onChange={(e) => setName(e.target.value)} minLength={2} maxLength={60} autoComplete="name" required /></label>
              <ErrorNote code={error} /><button className="btn btn-main" disabled={busy}>{t('continue')}</button>
            </form>
            : joined && !staff ? <Welcome onChoose={() => setJoined(false)} />
            : wide ? <div className="grid grid-cols-[15rem_minmax(0,1fr)_19rem] items-start gap-8"><AboutMe me={me} /><div className="min-w-0">{children}</div><MyProgress me={me} setMe={setData} /></div> : children}
        </main>
        {me?.name && !joined && !staff && <AskPim />}
        <footer className="pb-24 text-center"><Link href="/contact" className="inline-flex min-h-11 items-center px-3 text-sm text-quiet underline underline-offset-4">{t('contactSupport')}</Link></footer>
      </div>
    </MeContext>
  );
}

/** Once, right after a new person gives their name. Someone who came from a link, such as a job, goes straight there. */
function Welcome({ onChoose }: { onChoose: () => void }) {
  const { t } = useT();
  return (
    <section className="card mx-auto grid max-w-sm gap-4 text-center"><Pim mood="happy" />
      <h1 className="text-3xl">{t('whatBrings')}</h1><p className="text-quiet">{t('bothWays')}</p>
      <Link href="/app/new" className="btn btn-main" onClick={onChoose}>{t('needHelp')}</Link><Link href="/app/work/profile" className="btn btn-line" onClick={onChoose}>{t('wantWork')}</Link>
      <button className="min-h-11 text-sm font-medium text-accent" onClick={onChoose}>{t('lookAround')}</button>
    </section>
  );
}
