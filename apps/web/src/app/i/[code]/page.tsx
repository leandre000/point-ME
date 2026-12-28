import { cleanCode, isInviteCode, t } from '@pointme/shared';
import type { Metadata } from 'next';
import { headers } from 'next/headers';
import Link from 'next/link';
import { SiteFooter, SiteHeader } from '@/components/site/frame';
import { SandboxBar } from '@/components/ui';
import { pageLocale } from '@/lib/language';
import { API_URL, visitor } from '@/lib/session';

export const metadata: Metadata = { title: 'PointMe', robots: { index: false, follow: false }, referrer: 'no-referrer' };

/** A slow server is no reason to turn a guest away, so the page also works without the name. */
async function inviter(code: string): Promise<{ name: string } | null | undefined> {
  try {
    const res = await fetch(`${API_URL}/v1/public/invites/${code}`, { headers: visitor(await headers()), cache: 'no-store', signal: AbortSignal.timeout(5000) });
    return res.ok ? await res.json() as { name: string } : res.status === 404 ? null : undefined;
  } catch { return undefined; }
}

export default async function Invited({ params }: { params: Promise<{ code: string }> }) {
  const code = cleanCode((await params).code);
  const l = await pageLocale();
  const by = isInviteCode(code) ? await inviter(code) : null;
  const next = by === null ? '/app' : `/app/invite?code=${code}`;
  return <><SandboxBar /><SiteHeader l={l} /><main className="mx-auto grid max-w-xl gap-6 px-5 pt-12 pb-24">
    <h1 className="text-4xl sm:text-5xl">{by ? t(l, 'ivWelcome', { name: by.name }) : 'PointMe'}</h1>
    {by === null && <p>{t(l, 'ivUnknown')}</p>}<p className="text-lg">{t(l, 'ivWelcomeText')}</p>
    <Link href={`/login?${new URLSearchParams({ next })}`} className="btn btn-main justify-self-start">{t(l, 'ivWelcomeGo')}</Link>
  </main><SiteFooter l={l} /></>;
}
