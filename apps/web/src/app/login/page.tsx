'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { CodeForm, GoogleLink, useSite } from '@/components/sign-in';
import { ErrorNote, Logo, SandboxBar, WakingNote } from '@/components/ui';
import { LanguagePicker, useT } from '@/lib/i18n';

export default function Login() {
  const router = useRouter();
  const { t } = useT();
  const site = useSite();
  const [sent, setSent] = useState(false);
  const [q, setQ] = useState<{ next: string; error: string | null }>({ next: '/app', error: null });
  useEffect(() => { const p = new URLSearchParams(location.search); const next = p.get('next'); setQ({ next: next && /^\/[a-z]/i.test(next) ? next : '/app', error: p.get('error') }); }, []); // same-site paths only
  return (
    <><SandboxBar /><WakingNote />
      <header className="sticky top-0 z-30 border-b border-on-bar/12 bg-bar text-on-bar"><div className="mx-auto flex min-h-14 max-w-7xl items-center justify-between px-4"><Link href="/" aria-label="PointMe" className="flex min-h-11 items-center"><Logo /></Link><LanguagePicker light /></div></header>
      <main className="mx-auto grid min-h-[80dvh] max-w-sm content-center gap-6 px-5 py-8">
        <div><h1 className="text-4xl">{t(sent ? 'enterCode' : 'signInTitle')}</h1>{!sent && <p className="mt-2 text-quiet">{t('signInHint')}</p>}</div>
        {!sent && <ErrorNote code={q.error} />}
        <CodeForm onSent={setSent} onDone={() => router.push(q.next)} />
        {!sent && site.google && <><div className="flex items-center gap-3 text-sm text-quiet before:h-px before:grow before:bg-line after:h-px after:grow after:bg-line">{t('or')}</div><GoogleLink href={`/login/google?${new URLSearchParams({ next: q.next })}`}>{t('withGoogle')}</GoogleLink></>}
        <Link href="/contact" className="inline-flex min-h-11 items-center justify-self-center text-sm text-quiet underline underline-offset-4">{t('contactSupport')}</Link>
      </main></>
  );
}
