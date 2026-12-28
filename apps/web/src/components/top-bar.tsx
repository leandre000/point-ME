'use client';
import { isStaff, type IconName, type MeView } from '@pointme/shared';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import type { ReactNode } from 'react';
import { LanguagePicker, useT } from '@/lib/i18n';
import { tabOf, type Tab } from '@/lib/tabs';
import { FindBox } from './find-box';
import { Icon } from './icon';
import { Logo } from './ui';

/** The small round picture in the menu. */
function Me({ me }: { me: MeView }) {
  const size = 'size-6 shrink-0 rounded-full';
  // eslint-disable-next-line @next/next/no-img-element -- private images behind sign-in cannot go through the public image optimiser
  return me.photo ? <img src={`/api/people/${me.id}/photo/${me.photo}`} alt="" width={24} height={24} className={`${size} bg-background object-cover`} /> : <span aria-hidden="true" className={`${size} grid place-items-center bg-bar-mark text-sm leading-none font-bold text-bar`}>{me.name.slice(0, 1)}</span>;
}

/** One line at the top. On a phone the four pages move to the bottom, under the thumb. */
export function TopBar({ me }: { me: MeView | null }) {
  const { t } = useT();
  const path = usePathname();
  const router = useRouter();
  const staff = isStaff(me);
  const known = Boolean(me?.name);
  const tab = tabOf(path);
  const tabs: Array<[Tab, string, string, IconName, IconName]> = staff
    ? [['home', '/admin', t('staffHome'), 'home', 'homeFill'], ['alerts', '/app/alerts', t('alerts'), 'bell', 'bellFill'], ['account', '/app/account', t('tabAccount'), 'user', 'userFill']]
    : [['home', '/app', t('home'), 'home', 'homeFill'], ['jobs', '/app/work', t('tabJobs'), 'work', 'workFill'], ['alerts', '/app/alerts', t('alerts'), 'bell', 'bellFill'], ['account', '/app/account', t('tabAccount'), 'user', 'userFill']];
  const picture = (id: Tab, icon: IconName): ReactNode => (id === 'account' && me ? <Me me={me} /> : <Icon name={icon} />);
  return (
    <header className="sticky top-0 z-30 border-b border-on-bar/12 bg-bar text-on-bar">
      <div className="mx-auto flex min-h-14 max-w-7xl items-center gap-3 px-4 md:gap-6">
        <Link href={staff ? '/admin' : '/app'} aria-label="PointMe" className="flex min-h-11 shrink-0 items-center"><Logo small={known && !staff} /></Link>
        {known && !staff && <div className="min-w-0 grow md:max-w-md"><FindBox path={path} onSearch={(q) => router.push(`/app/find?${new URLSearchParams({ q })}`)} /></div>}
        {known ? <nav aria-label="PointMe" className="ml-auto flex max-md:fixed max-md:inset-x-0 max-md:bottom-0 max-md:ml-0 max-md:border-t max-md:border-on-bar/12 max-md:bg-bar max-md:pb-[env(safe-area-inset-bottom)]">
          {tabs.map(([id, href, label, icon, chosen]) => { const here = tab === id; const n = id === 'alerts' ? me!.unreadAlerts : 0; return (
            <Link key={id} href={href} aria-current={path === href ? 'page' : here ? 'true' : undefined} className={`relative flex min-h-14 min-w-0 flex-col items-center justify-center gap-0.5 px-1 text-center text-xs leading-tight font-semibold max-md:flex-1 md:min-w-20 ${here ? 'text-on-bar after:absolute after:inset-x-2 after:h-[3px] after:rounded-full after:bg-bar-mark max-md:after:top-0 md:after:bottom-0' : 'text-bar-quiet hover:text-on-bar'}`}>
              {picture(id, here ? chosen : icon)}<span className="max-w-full break-words">{label}</span>
              {n > 0 && <span className="absolute top-1 left-[calc(50%+4px)] min-w-4 rounded-full bg-urgent px-1 text-xs text-surface">{n > 99 ? '99+' : n}</span>}
            </Link>); })}
        </nav> : <div className="ml-auto"><LanguagePicker light /></div>}
      </div>
    </header>
  );
}
