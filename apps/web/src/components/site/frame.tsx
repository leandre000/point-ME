import { APP_DOWNLOAD_URL, CATEGORIES, t, type Locale } from '@pointme/shared';
import Link from 'next/link';
import { Icon } from '@/components/icon';
import { Logo, SandboxBar } from '@/components/ui';
import { LanguagePicker } from '@/lib/i18n';
import { site } from './text';

export function SiteHeader({ l, dark = false }: { l: Locale; dark?: boolean }) {
  const s = site[l];
  const link = `hidden rounded-full px-4 py-3 font-medium lg:block ${dark ? 'hover:bg-white/10' : 'hover:bg-mist'}`;
  return (
    <header className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-2 gap-y-3 px-5 py-5">
      <Link href="/" aria-label={t(l, 'home')}><Logo light={dark} /></Link>
      <nav className="flex items-center gap-1" aria-label={t(l, 'menu')}>
        <Link href="/#how" className={link}>{s.how}</Link><Link href="/#workers" className={link}>{s.workers}</Link><Link href="/help" className={link}>{t(l, 'help')}</Link>
        <LanguagePicker light={dark} refresh />
        <Link href="/login" className={`btn px-4 max-sm:px-3 ${dark ? 'border border-white/40 hover:bg-white/10' : 'btn-line'}`}>{t(l, 'signIn')}</Link>
      </nav>
    </header>
  );
}

/** A real file, so the browser downloads it straight away. */
export const DownloadButton = ({ l, className = 'btn-main' }: { l: Locale; className?: string }) => <a href={APP_DOWNLOAD_URL} className={`btn ${className}`}><Icon name="android" />{site[l].android}</a>;

export function SiteFooter({ l }: { l: Locale }) {
  const s = site[l];
  const groups: Array<[string, Array<[string, string]>]> = [
    [s.services, CATEGORIES.filter((c) => c.common).slice(0, 5).map((c) => [c.label[l], `/app/new?kind=${c.id}`])],
    [s.people, [[s.startEarning, '/app/work'], [s.plans, '/plan']]],
    [s.company, [[t(l, 'getApp'), '/get'], [t(l, 'help'), '/help'], [t(l, 'privacy'), '/privacy'], [t(l, 'terms'), '/terms'], [s.deletion, '/delete-account']]],
  ];
  return (
    <footer className="bg-pine-deep text-white">
      <div className="mx-auto grid max-w-6xl gap-x-12 gap-y-8 px-5 py-10 md:grid-cols-[1fr_2fr] md:py-12">
        <div><Link href="/" aria-label={t(l, 'home')} className="inline-block"><Logo light /></Link><p className="mt-3 text-white/75">{t(l, 'tagline')} {s.city}.</p></div>
        <div className="grid grid-cols-2 gap-x-6 gap-y-6 sm:grid-cols-3">{groups.map(([title, links]) => <nav key={title} aria-label={title}><p className="font-semibold">{title}</p><ul className="mt-1">{links.map(([label, href]) => <li key={label}><Link href={href} className="inline-block py-2 text-white/75 hover:text-white">{label}</Link></li>)}</ul></nav>)}</div>
      </div>
    </footer>
  );
}

/** Frame for the plain public pages. */
export function SitePage({ l, title, plain = false, children }: { l: Locale; title: string; /** Opened from the mobile app, which must not lead to a page that sells plans. */ plain?: boolean; children: React.ReactNode }) {
  return <><SandboxBar />{!plain && <SiteHeader l={l} />}<main className="mx-auto max-w-6xl px-5 pt-8 pb-24"><h1 className="max-w-2xl text-5xl sm:text-6xl">{title}</h1>{children}</main>{!plain && <SiteFooter l={l} />}</>;
}
