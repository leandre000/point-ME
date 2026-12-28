'use client';
import { formatRwf, PLANS, type MeView, type PlanId } from '@pointme/shared';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Icon } from '@/components/icon';
import { TopBar } from '@/components/top-bar';
import { ErrorNote, Notice, SandboxBar, useAction } from '@/components/ui';
import { api } from '@/lib/api';
import { useT } from '@/lib/i18n';

/** Plans are sold here, on the web. See docs/technical/payments.md for the app store reasoning. */
export default function Plan() {
  const { t, date } = useT();
  const [me, setMe] = useState<MeView | null>(null);
  const [{ sandbox, plansFree }, setSite] = useState<{ sandbox: boolean; plansFree?: boolean }>({ sandbox: false });
  const [status, setStatus] = useState<{ text: string; tone: 'info' | 'error' } | null>(null);
  const { busy, error, run } = useAction();
  useEffect(() => {
    api<MeView>('GET', '/me', undefined, { quiet: true }).then(setMe).catch(() => undefined);
    api<{ sandbox: boolean; plansFree?: boolean }>('GET', '/site', undefined, { quiet: true }).then(setSite).catch(() => undefined);
  }, []);
  const buy = (plan: PlanId) => run(async () => {
    setStatus(null);
    const p = await api<{ id: string }>('POST', '/billing/checkout', { plan });
    setStatus({ text: t('approveOnPhone'), tone: 'info' });
    for (let i = 0; i < 30; i++) {
      const c = await api<{ status: string; endsAt: string | null }>('POST', `/billing/payments/${p.id}/confirm`);
      if (c.status === 'paid') { setStatus({ text: t('planActive', { date: date(c.endsAt!) }), tone: 'info' }); setMe(await api<MeView>('GET', '/me')); return; }
      if (c.status === 'failed') { setStatus({ text: t('payFailed'), tone: 'error' }); return; }
      await new Promise((r) => { setTimeout(r, 4000); });
    }
    setStatus({ text: t('payPending'), tone: 'info' });
  });
  return (
    <><SandboxBar />
      <TopBar me={me} />
      <main className="mx-auto max-w-4xl px-5 py-6">
        {me && <Link href="/app/account" className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-accent"><Icon name="back" size={18} />{t('tabAccount')}</Link>}<h1 className="mt-4 max-w-2xl text-5xl">{t(plansFree ? 'planFreeTitle' : 'planTitle')}</h1><p className="mt-4 max-w-xl text-lg text-quiet">{t(plansFree ? 'planFreeIntro' : 'planIntro')}</p>
        {me?.plan && !plansFree && <div className="mt-6"><Notice tone="info">{t('planActive', { date: date(me.plan.endsAt) })}. {t('planStack')}</Notice></div>}
        <div className="mt-10 grid gap-5 sm:grid-cols-2">{Object.values(PLANS).map((p) => <section key={p.id} className="card grid gap-4"><h2 className="text-2xl">{t(p.id)}</h2><p className="font-display text-5xl font-bold">{formatRwf(p.priceRwf)}</p><p className="text-quiet">{t('planDays', { n: p.days })}</p>{plansFree ? null : me?.worker ? <button className={`btn ${p.id === 'monthly' ? 'btn-main' : 'btn-dark'}`} disabled={busy} onClick={() => void buy(p.id)}>{t(sandbox ? 'paySandbox' : 'payMomo')}</button> : <Link href={me ? '/app/work/profile' : '/login?next=/plan'} className="btn btn-line">{t(me ? 'setUpWorker' : 'signInToChoose')}</Link>}</section>)}</div>
        <div className="mt-6 grid gap-3">{status && <Notice tone={status.tone}>{status.text}</Notice>}<ErrorNote code={error} /></div>
      </main></>
  );
}
