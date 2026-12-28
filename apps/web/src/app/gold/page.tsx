'use client';
import { formatRwf, GOLD_DAYS, GOLD_MINUTES, isStaff, type GoldRulesView, type GoldView, type MeView } from '@pointme/shared';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Icon } from '@/components/icon';
import { TopBar } from '@/components/top-bar';
import { ErrorNote, GoldBadge, Notice, SandboxBar, useAction, useApi, Waiting } from '@/components/ui';
import { api, RequestError } from '@/lib/api';
import { useT } from '@/lib/i18n';
import { answerOf } from '@/lib/pay';

/** Sold here, on the website only: see docs/technical/payments.md. The exact result stands above the button. */
export default function Gold() {
  const { t, date } = useT();
  const [me, setMe] = useState<MeView | null>(null);
  const [mine, setMine] = useState<GoldView | null>(null);
  const [sandbox, setSandbox] = useState(false);
  const [status, setStatus] = useState<{ text: string; tone: 'info' | 'error' } | null>(null);
  const { data: rules, error: missing, reload } = useApi<GoldRulesView>('/public/gold');
  const { busy, error, run } = useAction();
  const load = useCallback(async () => {
    const who = await api<MeView>('GET', '/me', undefined, { quiet: true });
    setMe(who);
    if (!isStaff(who)) setMine(await api<GoldView>('GET', '/billing/gold', undefined, { quiet: true }));
  }, []);
  useEffect(() => {
    load().catch(() => undefined);
    api<{ sandbox: boolean }>('GET', '/site', undefined, { quiet: true }).then((s) => setSandbox(s.sandbox)).catch(() => undefined);
  }, [load]);
  const buy = (amount: number) => run(async () => {
    setStatus(null);
    try {
      const m = await api<{ id: string }>('POST', '/billing/gold', { amount });
      setStatus({ text: t('approveOnPhone'), tone: 'info' });
      const c = await answerOf(`/billing/gold/${m.id}/confirm`);
      if (c.status === 'paid') { await load(); setStatus({ text: t('goldThanks', { date: date(c.endsAt!) }), tone: 'info' }); }
      else setStatus(c.status === 'failed' ? { text: t('goldFailed'), tone: 'error' } : { text: t('goldPending'), tone: 'info' });
    } catch (e) {
      if (e instanceof RequestError && e.code === 'GOLD_PRICE') await load();
      throw e;
    }
  });
  const list = (title: string, lines: string[]) => <section className="card grid content-start gap-4"><h2 className="text-2xl">{title}</h2><ul className="grid gap-3">{lines.map((x) => <li key={x} className="flex gap-3"><Icon name="check" size={20} className="mt-0.5 text-accent" /><span>{x}</span></li>)}</ul></section>;
  return (
    <><SandboxBar />
      <TopBar me={me} />
      <main className="mx-auto grid max-w-4xl gap-6 px-5 py-6">
        <div>{me && <Link href="/app/account" className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-accent"><Icon name="back" size={18} />{t('tabAccount')}</Link>}
          <h1 className="mt-4 flex flex-wrap items-center gap-3 text-4xl"><Icon name="gem" size={36} className="rounded-lg bg-gold p-1.5 text-on-gold" />{t('gold')}</h1>
          <p className="mt-3 text-2xl font-semibold">{t('goldTitle')}</p><p className="mt-2 max-w-xl text-lg text-quiet">{t('goldIntro')}</p></div>
        {mine?.endsAt && <Notice tone="info">{t('goldUntil', { date: date(mine.endsAt) })}. {t('planStack')}</Notice>}
        <div className="grid gap-5 md:grid-cols-2">
          {list(t('goldForWorkers'), [t('goldPlanIn'), t('goldEarly', { n: GOLD_MINUTES }), t('goldSupport')])}
          {list(t('goldForClients'), [t('goldSupport'), t('goldNewFirst')])}
        </div>
        <section className="card flex flex-wrap items-center gap-3"><GoldBadge /><p className="min-w-0 flex-1 basis-60">{t('goldBadge')}</p></section>
        <section className="card grid gap-4" aria-live="polite">
          {!rules ? <Waiting error={missing} retry={reload} /> : !rules.on ? <p>{t('goldOff')}</p> : <>
            <p><strong className="font-display text-5xl font-bold">{formatRwf(mine?.amount ?? rules.price)}</strong> <span className="text-lg text-quiet">{t('goldDays', { n: GOLD_DAYS })}</span></p>
            {mine && mine.discount > 0 && <p><span className="text-quiet"><span className="sr-only">{t('goldFull')}: </span><s>{formatRwf(mine.price)}</s></span> <strong>{t('goldInvites', { percent: mine.discount })}</strong></p>}
            {mine && <div className="rounded-xl bg-tint p-4"><h2 className="text-lg">{t('goldAfter')}</h2><ul className="mt-2 grid gap-1"><li>{t('goldAfterGold', { date: date(mine.after.endsAt) })}</li>{mine.after.planEndsAt && <li>{t('goldAfterPlan', { date: date(mine.after.planEndsAt) })}</li>}{mine.after.daysKept > 0 && <li>{t('goldDaysKept', { n: mine.after.daysKept })}</li>}</ul></div>}
            <p className="text-quiet">{t('goldNoRenew')}</p>
            {mine && me?.invites && <Link href="/app/invite" className="inline-flex min-h-11 items-center gap-2 justify-self-start font-semibold text-accent"><Icon name="share" size={18} />{t('goldInvite')}</Link>}
            {mine ? <button className="btn btn-main justify-self-start" disabled={busy} onClick={() => void buy(mine.amount)}>{t(sandbox ? 'paySandbox' : 'payMomo')}</button> : !me && <Link href="/login?next=/gold" className="btn btn-line justify-self-start">{t('signIn')}</Link>}
          </>}
          {status && <Notice tone={status.tone}>{status.text}</Notice>}<ErrorNote code={error} />
        </section>
      </main></>
  );
}
