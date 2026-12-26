'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { CodeForm, GoogleLink, useSite } from '@/components/sign-in';
import { ErrorNote, Logo, SandboxBar } from '@/components/ui';
import { LanguagePicker, useT } from '@/lib/i18n';

export default function Login() {
  const router = useRouter();
  const { t } = useT();
  const site = useSite();
  const [kind, setKind] = useState<'phone' | 'email'>('phone');
  const [sent, setSent] = useState(false);
  const [q, setQ] = useState<{ next: string; error: string | null }>({ next: '/app', error: null });
  useEffect(() => { const p = new URLSearchParams(location.search); const next = p.get('next'); setQ({ next: next && /^\/[a-z]/i.test(next) ? next : '/app', error: p.get('error') }); }, []); // same-site paths only
  return (
    <><SandboxBar />
      <main className="mx-auto grid min-h-[90dvh] max-w-sm content-center gap-6 px-5 py-8">
        <div className="flex items-center justify-between"><Logo /><LanguagePicker /></div>
        <div><h1 className="text-4xl">{t(sent ? 'enterCode' : 'signInTitle')}</h1>{!sent && <p className="mt-2 text-slate">{t('signInHint')}</p>}</div>
        {!sent && <ErrorNote code={q.error} />}
        {!sent && site.email && <div role="group" aria-label={t('waysIn')} className="grid grid-cols-2 gap-1 rounded-xl bg-mist p-1">{(['phone', 'email'] as const).map((k) => <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)} className={`min-h-11 rounded-lg font-semibold ${kind === k ? 'bg-white text-pine shadow-sm' : 'text-slate hover:text-ink'}`}>{t(k === 'phone' ? 'byPhone' : 'byEmail')}</button>)}</div>}
        <CodeForm key={kind} kind={kind} onSent={setSent} onDone={() => router.push(q.next)} />
        {!sent && site.google && <><div className="flex items-center gap-3 text-sm text-slate before:h-px before:grow before:bg-line after:h-px after:grow after:bg-line">{t('or')}</div><GoogleLink href={`/login/google?${new URLSearchParams({ next: q.next })}`}>{t('withGoogle')}</GoogleLink></>}
      </main></>
  );
}
