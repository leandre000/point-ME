'use client';
import { atLeast, type IconName, type MeView, type Role, type StaffDoorView } from '@pointme/shared';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Icon } from '@/components/icon';
import { StaffDoor } from './door';
import { Logo, OfflineBar, SandboxBar, useApi, Waiting } from '@/components/ui';

/** The side menu. Each page has one place, and nobody sees a page their role cannot open. */
const GROUPS: ReadonlyArray<readonly [string, ReadonlyArray<readonly [string, string, IconName, Role]>]> = [
  ['Today', [['/admin', 'Today', 'home', 'support'], ['/admin/support', 'Support', 'chat', 'support']]],
  ['People', [['/admin/people', 'People', 'user', 'support'], ['/admin/staff', 'Staff', 'idCard', 'super']]],
  ['Work', [['/admin/jobs', 'Jobs', 'work', 'support'], ['/admin/services', 'Services', 'search', 'support'], ['/admin/ratings', 'Ratings', 'starFill', 'support']]],
  ['Trust and safety', [['/admin/reports', 'Reports', 'warning', 'admin'], ['/admin/workers', 'ID checks', 'shield', 'admin'], ['/admin/endorsements', 'Endorsements', 'star', 'admin']]],
  ['Money', [['/admin/payments', 'Plans and payments', 'wallet', 'admin'], ['/admin/gold', 'PointMe Gold', 'gem', 'super'], ['/admin/invites', 'Invites', 'share', 'admin']]],
  ['Settings', [['/admin/log', 'Activity log', 'clock', 'admin'], ['/admin/system', 'System', 'settings', 'admin'], ['/app/account', 'My account', 'user', 'support']]],
];
const RoleContext = createContext<Role>('member');
export const useRole = () => useContext(RoleContext);
export const when = (at: string) => new Date(at).toLocaleString('en-GB', { timeZone: 'Africa/Kigali', dateStyle: 'medium', timeStyle: 'short' });

/** Staff only, English only. The server checks the role on every request. This only hides what would be refused. */
export function StaffFrame({ children }: { children: ReactNode }) {
  const path = usePathname();
  const { data: me, error, reload } = useApi<MeView>('/me', 60_000);
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  const role = me?.role ?? 'member';
  // The super admin's pages open with a password. Asked again now and then, because the door shuts by itself.
  const { data: door, error: doorError, reload: look } = useApi<StaffDoorView>(role === 'super' ? '/me/staff-door' : null, 60_000);
  const shut = role === 'super' && !door?.open;
  const groups = GROUPS.map(([name, pages]) => [name, pages.filter(([, , , needed]) => atLeast(role, needed))] as const).filter(([, pages]) => pages.length);
  const here = groups.flatMap(([, pages]) => pages).find(([href]) => href === path)?.[1] ?? 'Menu';
  const menu = groups.map(([name, pages]) => (
    <div key={name}><p className="px-3 pt-4 pb-1 text-xs font-semibold text-quiet" id={`menu-${name}`}>{name}</p>
      <ul aria-labelledby={`menu-${name}`}>{pages.map(([href, label, icon]) => <li key={href}><Link href={href} aria-current={path === href ? 'page' : undefined} className="flex min-h-11 items-center gap-3 rounded-xl px-3 font-medium text-quiet hover:bg-background hover:text-ink aria-[current]:bg-tint aria-[current]:text-accent"><Icon name={icon} size={20} />{label}</Link></li>)}</ul></div>
  ));
  return (
    <div lang="en" className="min-h-dvh bg-background"><OfflineBar /><SandboxBar />
      <header className="sticky top-0 z-30 border-b border-on-bar/12 bg-bar text-on-bar"><div className="mx-auto flex min-h-14 max-w-7xl items-center justify-between gap-3 px-4">
        <Link href={role === 'member' ? '/app' : '/admin'} aria-label="Home" className="flex items-center gap-3"><Logo />{role !== 'member' && <span className="rounded-full border border-bar-quiet px-3 py-1 text-sm font-semibold">Staff</span>}</Link>
        {role !== 'member' && <Link href="/app/alerts" className="flex min-h-11 items-center gap-2 px-2 text-sm font-semibold"><Icon name="bell" />Alerts{(me?.unreadAlerts ?? 0) > 0 && <span className="rounded-full bg-urgent px-2 text-xs text-surface">{me!.unreadAlerts}</span>}</Link>}
      </div></header>
      <div className={`mx-auto max-w-7xl px-5 py-6 ${role !== 'member' && !shut ? 'lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-10' : ''}`}>
        {role !== 'member' && !shut && <nav aria-label="Staff pages" className="mb-6 lg:mb-0">
          <button type="button" aria-expanded={open} aria-controls="staff-menu" onClick={() => setOpen(!open)} className="btn btn-line w-full justify-between lg:hidden"><span>{here}</span><Icon name="caret" size={18} className={open ? '-rotate-90' : 'rotate-90'} /><span className="sr-only">Menu</span></button>
          <div id="staff-menu" className={`${open ? '' : 'max-lg:hidden'} card mt-3 p-2 pt-0 lg:sticky lg:top-20 lg:mt-0`}>{menu}</div>
        </nav>}
        <main className="grid min-w-0 content-start gap-8">{!me ? <Waiting error={error} retry={reload} /> : role === 'member' ? <div className="grid gap-4"><h1 className="text-3xl">This page is for PointMe staff.</h1><Link href="/app" className="btn btn-main justify-self-start">Home</Link></div> : shut ? door ? <StaffDoor door={door} onOpen={look} /> : <Waiting error={doorError} retry={look} /> : <RoleContext value={role}>{children}</RoleContext>}</main>
      </div>
    </div>
  );
}
