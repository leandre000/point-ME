'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Logo, Notice, useAction } from '@/components/ui';
import { api } from '@/lib/api';

export default function Login() {
  const router = useRouter();
  const { busy, error, run } = useAction();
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
    <main className="mx-auto grid min-h-dvh max-w-sm content-center gap-6 px-5">
      <Logo /><h1 className="text-4xl">{sent ? 'Enter your code' : 'Sign in with your phone'}</h1>
      <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
        {sent ? <label className="grid gap-2 font-medium">6-digit code sent to {phone}<input className="field text-2xl tracking-[.3em]" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} autoFocus required /></label>
          : <label className="grid gap-2 font-medium">Phone number<input className="field" type="tel" autoComplete="tel" placeholder="078 000 0000" value={phone} onChange={(e) => setPhone(e.target.value)} required /></label>}
        {error && <Notice>{error.message}</Notice>}
        <button className="btn btn-dark" disabled={busy}>{busy ? 'One moment' : sent ? 'Sign in' : 'Send code'}</button>
        {sent && <button type="button" className="py-2 text-sm font-medium text-moss" onClick={() => { setSent(false); setCode(''); }}>Use another number</button>}
      </form>
    </main>
  );
}
