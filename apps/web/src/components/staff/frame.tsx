'use client';
import { atLeast, type MeView, type Role } from '@pointme/shared';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { createContext, useContext, type ReactNode } from 'react';
import { Logo, SandboxBar, useApi, Waiting } from '@/components/ui';

const PAGES: ReadonlyArray<readonly [string, string, Role]> = [['/admin', 'Overview', 'support'], ['/admin/people', 'People', 'support'], ['/admin/workers', 'ID checks', 'admin'], ['/admin/endorsements', 'Endorsements', 'admin'], ['/admin/invites', 'Invites', 'admin'], ['/admin/jobs', 'Jobs', 'support'], ['/admin/reports', 'Reports', 'admin'], ['/admin/support', 'Support', 'support'], ['/admin/payments', 'Plans', 'admin'], ['/admin/services', 'Services', 'support'], ['/admin/staff', 'Staff', 'super'], ['/admin/log', 'Activity log', 'admin'], ['/admin/system', 'System', 'admin']];
const RoleContext = createContext<Role>('member');
export const useRole = () => useContext(RoleContext);
export const when = (at: string) => new Date(at).toLocaleString('en-GB', { timeZone: 'Africa/Kigali', dateStyle: 'medium', timeStyle: 'short' });

/** Staff only, English only. The server checks the role on every request. This only hides what would be refused. */
export function StaffFrame({ children }: { children: ReactNode }) {
  const path = usePathname();
  const { data: me, error, reload } = useApi<MeView>('/me', 60_000);
  const role = me?.role ?? 'member';
  return (
    <div lang="en" className="min-h-dvh bg-background"><SandboxBar />
      <header className="border-b border-line bg-surface"><div className="mx-auto max-w-5xl px-5 py-4"><Link href="/app" aria-label="Home"><Logo /></Link></div>
        {role !== 'member' && <nav aria-label="Staff pages" className="mx-auto flex max-w-5xl flex-wrap gap-x-1 px-3 pb-2">{PAGES.filter(([, , needed]) => atLeast(role, needed)).map(([href, label]) => <Link key={href} href={href} aria-current={path === href ? 'page' : undefined} className="inline-flex min-h-11 items-center rounded-full px-3 text-sm font-semibold text-quiet hover:text-ink aria-[current]:bg-action aria-[current]:text-on-action">{label}</Link>)}</nav>}
      </header>
      <main className="mx-auto grid max-w-5xl gap-8 px-5 py-8">{!me ? <Waiting error={error} retry={reload} /> : role === 'member' ? <div className="grid gap-4"><h1 className="text-3xl">This page is for PointMe staff.</h1><Link href="/app" className="btn btn-main justify-self-start">Home</Link></div> : <RoleContext value={role}>{children}</RoleContext>}</main>
    </div>
  );
}
