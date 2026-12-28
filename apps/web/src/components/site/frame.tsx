import { APP_DOWNLOAD_URL, LOCALE_NAMES, LOCALES, t, type Locale } from '@pointme/shared';
import { cookies } from 'next/headers';
import Image, { type StaticImageData } from 'next/image';
import Link from 'next/link';
import { Icon } from '@/components/icon';
import { Logo, SandboxBar } from '@/components/ui';
import { LanguagePicker } from '@/lib/i18n';
import { site } from './text';

export async function SiteHeader({ l }: { l: Locale }) {
  // Someone who is signed in reads Help and Privacy too. Their way back is Home, not a new sign-in.
  const inside = (await cookies()).has('pm_refresh');
  return (
    <header className="sticky top-0 z-30 border-b border-on-bar/12 bg-bar text-on-bar"><div className="mx-auto flex min-h-14 max-w-7xl items-center justify-between gap-1 px-4">
      <Link href="/" aria-label="PointMe" className="flex min-h-11 shrink-0 items-center"><Logo /></Link>
      <nav className="flex min-w-0 items-center sm:gap-3" aria-label={t(l, 'menu')}>
        <Link href="/get" aria-label={t(l, 'getApp')} className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full font-medium hover:bg-on-bar/10 sm:px-4"><Icon name="download" className="sm:hidden" /><span className="max-sm:hidden">{t(l, 'getApp')}</span></Link>
        <LanguagePicker light refresh compact />
        <Link href={inside ? '/app' : '/login'} className="btn min-h-11 border border-bar-quiet px-4 whitespace-nowrap hover:bg-on-bar/10 max-sm:px-2.5 max-sm:text-sm">{t(l, inside ? 'home' : 'signIn')}</Link>
      </nav>
    </div></header>
  );
}

export function PhoneShot({ src, alt, className = '' }: { src: StaticImageData; alt: string; className?: string }) {
  return <div className={`relative aspect-[1080/2340] w-full overflow-hidden rounded-[2.4rem] border-[9px] border-pine-deep bg-background ${className}`}><div className="absolute inset-x-0 top-3 bottom-0"><Image src={src} alt={alt} fill sizes="270px" className="object-cover object-top" /></div></div>;
}

/** A real file, so the browser downloads it straight away. */
export const DownloadButton = ({ l, className = 'btn-main' }: { l: Locale; className?: string }) => <a href={APP_DOWNLOAD_URL} className={`btn ${className}`}><Icon name="android" />{site[l].android}</a>;

export function SiteFooter({ l }: { l: Locale }) {
  const links: Array<[string, string]> = [[t(l, 'help'), '/help'], [t(l, 'contactSupport'), '/contact'], [t(l, 'privacy'), '/privacy'], [t(l, 'terms'), '/terms'], [site[l].deletion, '/delete-account'], [site[l].security, '/security']];
  const link = 'inline-flex min-h-11 items-center text-bar-quiet underline-offset-4 hover:text-on-bar hover:underline';
  return (
    <footer className="border-t border-on-bar/12 bg-bar text-on-bar">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-10 gap-y-3 px-5 py-8">
        <Link href="/" aria-label={t(l, 'home')}><Logo /></Link>
        <ul className="flex flex-wrap gap-x-6">{links.map(([label, href]) => <li key={href}><Link href={href} className={link}>{label}</Link></li>)}</ul>
        <ul aria-label={t(l, 'language')} className="flex flex-wrap gap-x-5">{LOCALES.map((x) => <li key={x}><a href={`?lang=${x}`} lang={x} aria-current={x === l ? 'true' : undefined} className={`${link} aria-[current]:font-semibold aria-[current]:text-on-bar`}>{LOCALE_NAMES[x]}</a></li>)}</ul>
      </div>
    </footer>
  );
}

/** Frame for the plain public pages. */
export function SitePage({ l, title, plain = false, children }: { l: Locale; title: string; /** Opened from the mobile app, which must not lead to a page that sells plans. */ plain?: boolean; children: React.ReactNode }) {
  return <><SandboxBar />{!plain && <SiteHeader l={l} />}<main className="mx-auto max-w-6xl px-5 pt-8 pb-24"><h1 className="max-w-2xl text-5xl sm:text-6xl">{title}</h1>{children}</main>{!plain && <SiteFooter l={l} />}</>;
}
