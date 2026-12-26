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
        <Link href="/login" className={`btn px-4 ${dark ? 'border border-white/40 hover:bg-white/10' : 'btn-line'}`}>{t(l, 'signIn')}</Link>
      </nav>
    </header>
  );
}

/** A real file, so the browser downloads it straight away. */
export const DownloadButton = ({ l, className = 'btn-main' }: { l: Locale; className?: string }) => <a href={APP_DOWNLOAD_URL} className={`btn ${className}`}><Icon name="android" />{site[l].android}</a>;

export function SiteFooter({ l }: { l: Locale }) {
  const s = site[l];
  const groups: Array<[string, Array<[string, string]>]> = [
    [s.services, CATEGORIES.filter((c) => c.id !== 'other').slice(0, 6).map((c) => [c.label[l], `/app/new?kind=${c.id}`])],
    [s.people, [[s.startEarning, '/app/work'], [s.plans, '/plan']]],
    [s.company, [[t(l, 'getApp'), '/get'], [t(l, 'help'), '/help'], [t(l, 'privacy'), '/privacy'], [t(l, 'terms'), '/terms'], [s.deletion, '/delete-account']]],
  ];
  return (
    <footer className="overflow-hidden bg-pine-deep text-white">
      <div className="mx-auto grid max-w-6xl gap-12 px-5 pt-20 md:grid-cols-[1.4fr_2fr]">
        <div><p className="max-w-xs font-display text-3xl font-bold tracking-tight text-balance">{t(l, 'tagline')}</p><p className="mt-3 text-white/75">{s.city}</p><DownloadButton l={l} className="mt-7 border border-white/40 hover:bg-white/10" /></div>
        <div className="grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-3">{groups.map(([title, links]) => <nav key={title} aria-label={title}><p className="font-semibold">{title}</p><ul className="mt-2">{links.map(([label, href]) => <li key={label}><Link href={href} className="inline-block py-2.5 text-white/75 hover:text-white">{label}</Link></li>)}</ul></nav>)}</div>
      </div>
      <svg aria-hidden="true" viewBox="0 0 1000 215" className="mt-10 block w-full text-pine"><text x="500" y="228" textAnchor="middle" textLength="960" lengthAdjust="spacingAndGlyphs" fill="currentColor" fontSize="262" fontWeight="700" className="font-display">PointMe</text></svg>
    </footer>
  );
}

/** Frame for the plain public pages. */
export function SitePage({ l, title, plain = false, children }: { l: Locale; title: string; /** Opened from the mobile app, which must not lead to a page that sells plans. */ plain?: boolean; children: React.ReactNode }) {
  return <><SandboxBar />{!plain && <SiteHeader l={l} />}<main className="mx-auto max-w-6xl px-5 pt-8 pb-24"><h1 className="max-w-2xl text-5xl sm:text-6xl">{title}</h1>{children}</main>{!plain && <SiteFooter l={l} />}</>;
}
