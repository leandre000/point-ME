'use client';
import { formatRwf, PLANS, type MeView, type PlanId } from '@pointme/shared';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Logo, Notice, useAction } from '@/components/ui';
import { api } from '@/lib/api';

/** Plans are sold here, on the web. See docs/technical/payments.md for the app store reasoning. */
export default function Plan() {
  const [me, setMe] = useState<MeView | null>(null);
  const [status, setStatus] = useState('');
  const { busy, error, run } = useAction();
  useEffect(() => { fetch('/api/me').then((r) => (r.ok ? r.json() : null)).then(setMe).catch(() => undefined); }, []);
  const buy = (plan: PlanId) => run(async () => {
    setStatus('Approve the payment on your phone.');
    const p = await api<{ id: string }>('POST', '/billing/checkout', { plan });
    for (let i = 0; i < 30; i++) {
      const c = await api<{ status: string; endsAt: string | null }>('POST', `/billing/payments/${p.id}/confirm`);
      if (c.status === 'paid') { setStatus(`Your plan is active until ${new Date(c.endsAt!).toLocaleDateString('en-RW')}.`); setMe(await api<MeView>('GET', '/me')); return; }
      if (c.status === 'failed') { setStatus('The payment did not go through. You were not charged.'); return; }
      await new Promise((r) => setTimeout(r, 4000));
    }
    setStatus('Still waiting for Mobile Money. If you approved it, refresh in a minute.');
  });
  return (
    <main className="mx-auto max-w-4xl px-5 py-10"><Link href="/" aria-label="Home"><Logo /></Link><h1 className="mt-12 max-w-2xl text-5xl">A flat plan. No cut of your work.</h1><p className="mt-4 max-w-xl text-lg text-slate">Your first two finished jobs are free. After that, a plan lets you send unlimited offers. If your plan ends, you can still finish jobs you already have.</p>
      {me?.plan && <div className="mt-6"><Notice tone="info">Active until {new Date(me.plan.endsAt).toLocaleDateString('en-RW')}. Paying again adds more days.</Notice></div>}
      <div className="mt-10 grid gap-5 sm:grid-cols-2">{Object.values(PLANS).map((p) => <section key={p.id} className="card grid gap-4"><h2 className="text-2xl">{p.name}</h2><p className="font-display text-5xl font-bold">{formatRwf(p.priceRwf)}</p><p className="text-slate">{p.days} days of unlimited offers. Does not renew by itself.</p>{me?.worker ? <button className="btn btn-main" disabled={busy} onClick={() => void buy(p.id)}>Pay with Mobile Money</button> : <Link href={me ? '/app' : '/login?next=/plan'} className="btn btn-line">{me ? 'Set up your worker profile in the app first' : 'Sign in to choose'}</Link>}</section>)}</div>
      {status && <div className="mt-6"><Notice tone="info">{status}</Notice></div>}{error && <div className="mt-6"><Notice>{error.message}</Notice></div>}
    </main>
  );
}
