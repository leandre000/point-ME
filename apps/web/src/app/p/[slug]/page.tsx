import { t, type PublicProfileView } from '@pointme/shared';
import type { Metadata } from 'next';
import { headers } from 'next/headers';
import Link from 'next/link';
import { cache } from 'react';
import { ProfileHead, ProfileParts } from '@/components/profile';
import { SiteFooter, SiteHeader } from '@/components/site/frame';
import { SandboxBar } from '@/components/ui';
import { pageLocale } from '@/lib/language';
import { API_URL, visitor } from '@/lib/session';

/** Never kept, so a page the worker turned off is gone at once. `null` is closed, `undefined` is a server that did not answer. */
const load = cache(async (slug: string): Promise<PublicProfileView | null | undefined> => {
  try {
    const res = await fetch(`${API_URL}/v1/public/workers/${encodeURIComponent(slug)}`, { headers: visitor(await headers()), cache: 'no-store' });
    return res.ok ? await res.json() as PublicProfileView : res.status === 404 ? null : undefined;
  } catch { return undefined; }
});
type Props = { params: Promise<{ slug: string }> };

/** Search engines keep copies, and a copy would outlive the worker's wish. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await load((await params).slug);
  return { title: p?.name ?? 'PointMe', description: p?.headline, robots: { index: false, follow: false, noarchive: true }, referrer: 'no-referrer' };
}

export default async function PublicProfile({ params }: Props) {
  const { slug } = await params;
  const l = await pageLocale();
  const p = await load(slug);
  return <><SandboxBar /><SiteHeader l={l} /><main className="mx-auto grid max-w-xl gap-5 px-5 pt-6 pb-24">
    {p ? <><ProfileHead p={p} face={p.hasPhoto
      // eslint-disable-next-line @next/next/no-img-element -- the image optimiser would keep a copy after the page is turned off
      ? <img src={`/api/public/workers/${encodeURIComponent(slug)}/photo`} alt="" width={96} height={96} className="size-24 shrink-0 rounded-full bg-background object-cover" />
      : <span className="grid size-24 shrink-0 place-items-center rounded-full bg-action font-display text-4xl font-bold text-on-action" aria-hidden="true">{p.name.slice(0, 1)}</span>}><Link href="/app/new" className="btn btn-main justify-self-start">{t(l, 'pfPublicCta')}</Link></ProfileHead><ProfileParts p={p} /></>
      : <><h1 className="text-4xl">PointMe</h1><p className="text-lg">{t(l, p === null ? 'pfPublicGone' : 'error.API_DOWN')}</p><Link href="/" className="btn btn-line justify-self-start">{t(l, 'home')}</Link></>}
  </main><SiteFooter l={l} /></>;
}
