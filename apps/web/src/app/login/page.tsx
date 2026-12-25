'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ErrorNote, Logo, SandboxBar, useAction } from '@/components/ui';
import { api } from '@/lib/api';
import { LanguagePicker, useT } from '@/lib/i18n';

export default function Login() {
  const router = useRouter();
  const { t } = useT();
  const { busy, error, setError, run } = useAction();
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const submit = () => run(async () => {
    if (!sent) { await api('POST', '/auth/otp', { phone }); setSent(true); return; }
    await api('POST', '/auth/verify', { phone, code });
    const next = new URLSearchParams(location.search).get('next');
    router.push(next && /^\/[a-z]/i.test(next) ? next : '/app'); // same-site paths only
  });
  return (
    <><SandboxBar />
      <main className="mx-auto grid min-h-[90dvh] max-w-sm content-center gap-6 px-5 py-8">
        <div className="flex items-center justify-between"><Logo /><LanguagePicker /></div>
        <div><h1 className="text-4xl">{t(sent ? 'enterCode' : 'signInTitle')}</h1>{!sent && <p className="mt-2 text-slate">{t('signInHint')}</p>}</div>
        <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
          {sent ? <label key="code" className="grid gap-2 font-medium">{t('codeSent', { phone })}<input className="field text-2xl tracking-[.3em]" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} autoFocus required /></label>
            : <label key="phone" className="grid gap-2 font-medium">{t('phone')}<input className="field" type="tel" autoComplete="tel" placeholder="078 000 0000" value={phone} onChange={(e) => setPhone(e.target.value)} required /></label>}
          <ErrorNote code={error} />
          <button className="btn btn-main" disabled={busy}>{busy ? t('loading') : t(sent ? 'signIn' : 'sendCode')}</button>
          {sent && <button type="button" className="min-h-11 text-sm font-medium text-moss" onClick={() => { setSent(false); setCode(''); setError(null); }}>{t('otherNumber')}</button>}
        </form>
      </main></>
  );
}
