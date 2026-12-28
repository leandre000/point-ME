'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import type { MessageKey } from '@pointme/shared';
import { CodeForm, GoogleLink, PasswordForm, useSite } from '@/components/sign-in';
import { ErrorNote, Logo, SandboxBar, WakingNote } from '@/components/ui';
import { LanguagePicker, useT } from '@/lib/i18n';

type Way = 'password' | 'code' | 'join' | 'forgot';
const HEAD: Record<Way, readonly [MessageKey, MessageKey]> = { password: ['signIn', 'signInHint'], code: ['emailCode', 'emailCodeHint'], join: ['joinTitle', 'joinHint'], forgot: ['forgotTitle', 'forgotHint'] };

export default function Login() {
  const router = useRouter();
  const { t } = useT();
  const site = useSite();
  const [sent, setSent] = useState(false);
  const [way, setWay] = useState<Way>('password');
  const [email, setEmail] = useState('');
  // On a slow phone the page is there before its code. Until then a press would do nothing, so the buttons wait.
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const go = (to: Way) => { setWay(to); setSent(false); setQ({ ...q, error: null }); };
  const done = () => router.push(q.next);
  const [q, setQ] = useState<{ next: string; error: string | null }>({ next: '/app', error: null });
  useEffect(() => { const p = new URLSearchParams(location.search); const next = p.get('next'); setQ({ next: next && /^\/[a-z]/i.test(next) ? next : '/app', error: p.get('error') }); }, []); // same-site paths only
  return (
    <><SandboxBar /><WakingNote />
      <header className="sticky top-0 z-30 border-b border-on-bar/12 bg-bar text-on-bar"><div className="mx-auto flex min-h-14 max-w-7xl items-center justify-between px-4"><Link href="/" aria-label="PointMe" className="flex min-h-11 items-center"><Logo /></Link><LanguagePicker light /></div></header>
      <main className="mx-auto grid min-h-[80dvh] max-w-sm content-center gap-6 px-5 py-8">
        <div><h1 className="text-4xl">{t(sent ? 'enterCode' : HEAD[way][0])}</h1>{!sent && <p className="mt-2 text-quiet">{t(HEAD[way][1])}</p>}</div>
        {!sent && <ErrorNote code={q.error} />}
        {way === 'password' ? <PasswordForm email={email} onEmail={setEmail} onForgot={() => go('forgot')} onDone={done} /> : <CodeForm key={way} way={way} email={email} onEmail={setEmail} onSent={setSent} onDone={done} />}
        {!sent && (way === 'password' ? <button type="button" className="btn btn-line" disabled={!ready} onClick={() => go('code')}>{t('emailCode')}</button> : <button type="button" className="btn btn-line" onClick={() => go('password')}>{t(way === 'join' ? 'haveAccount' : 'usePassword')}</button>)}
        {!sent && way !== 'forgot' && site.google && <><div className="flex items-center gap-3 text-sm text-quiet before:h-px before:grow before:bg-line after:h-px after:grow after:bg-line">{t('or')}</div><GoogleLink href={`/login/google?${new URLSearchParams({ next: q.next })}`}>{t('withGoogle')}</GoogleLink></>}
        {!sent && way !== 'join' && <button type="button" className="min-h-11 font-medium text-accent" disabled={!ready} onClick={() => go('join')}>{t('joinNew')}</button>}
        <Link href="/contact" className="inline-flex min-h-11 items-center justify-self-center text-sm text-quiet underline underline-offset-4">{t('contactSupport')}</Link>
      </main></>
  );
}
