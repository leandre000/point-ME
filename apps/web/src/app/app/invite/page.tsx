'use client';
import { INVITE_STATE_TEXT, inviteBadge, nextInviteBadge, type InvitesView } from '@pointme/shared';
import { useEffect, useRef, useState } from 'react';
import { AccountTitle } from '@/components/back';
import { Share } from '@/components/profile';
import { ErrorNote, useAction, useApi, Waiting } from '@/components/ui';
import { api } from '@/lib/api';
import { useT } from '@/lib/i18n';
import { useMe } from '@/lib/me';

type On = Extract<InvitesView, { on: true }>;
type Props = { v: On; onDone: (v: InvitesView) => void };

export default function Invite() {
  const { t, date } = useT();
  const { data: v, setData, error, reload } = useApi<InvitesView>('/me/invites');
  if (!v) return <div className="mx-auto grid max-w-xl gap-5"><AccountTitle title="ivTitle" /><Waiting error={error} retry={reload} /></div>;
  if (!v.on) return <div className="mx-auto grid max-w-xl gap-5"><AccountTitle title="ivTitle" /><p>{t('ivOff')}</p></div>;
  const badge = inviteBadge(v.done);
  const next = nextInviteBadge(v.done);
  return (
    <div className="mx-auto grid max-w-xl gap-5"><div><AccountTitle title="ivTitle" /><p className="mt-2 text-quiet">{t('ivIntro')}</p></div>
      {v.canClaim && <Claim v={v} onDone={setData} />}
      {v.invitedBy && <p className="font-semibold">{t('ivInvitedBy', { name: v.invitedBy })}</p>}
      <section className="card grid gap-4"><div><p className="text-sm text-quiet">{t('ivCode')}</p><p className="font-display text-4xl font-bold tracking-[.12em]">{v.code}</p></div><Share main label={t('ivShare')} text={t('ivShareText', { url: `${location.origin}/i/${v.code}` })} />
        <details><summary className="flex min-h-11 cursor-pointer items-center font-semibold">{t('ivHow')}</summary><ol className="ml-5 grid list-decimal gap-2"><li>{t('ivHow1')}</li><li>{t('ivHow2')}</li><li>{t('ivHow3', { n: v.rules.pointsPerInvite, max: v.rules.monthlyLimit })}</li></ol><p className="mt-3 text-sm text-quiet">{t('ivPrivacy')}</p></details></section>
      <section className="card grid gap-3"><h2 className="text-2xl">{t('ivList')}</h2>
        {v.invites.length ? <ul className="divide-y divide-line">{v.invites.map((i) => <li key={i.id} className="flex items-start justify-between gap-4 py-3"><div className="min-w-0"><p className="font-semibold break-words">{i.name}</p><p className="text-sm text-quiet">{t(INVITE_STATE_TEXT[i.state])}. {date(i.joinedAt)}</p></div>{i.points > 0 && <p className="font-semibold whitespace-nowrap">+{i.points}<span className="sr-only"> {t('ivPoints')}</span></p>}</li>)}</ul> : <p className="text-quiet">{t('ivEmpty')}</p>}</section>
      <Days v={v} onDone={setData} />
      <section className="card grid gap-2"><h2 className="text-2xl">{t('ivBadge')}</h2><p className="font-display text-xl font-bold">{badge ? t(badge.label) : t('ivBadgeNone')}</p>{next && <p>{t('ivBadgeNext', { badge: t(next.label), n: next.from })}</p>}<p className="text-sm text-quiet">{t('ivBadgeNote')}</p></section>
    </div>
  );
}

/** A code from a link is already filled in. The person still presses the button: their name goes to somebody. */
function Claim({ onDone }: Props) {
  const { t } = useT();
  const { busy, error, run } = useAction();
  const [code, setCode] = useState('');
  useEffect(() => { setCode(new URLSearchParams(location.search).get('code') ?? ''); }, []);
  return (
    <form method="post" className="card grid gap-4" onSubmit={(e) => { e.preventDefault(); void run(async () => onDone(await api<InvitesView>('POST', '/me/invites/claim', { code }))); }}>
      <div><h2 className="text-2xl">{t('ivClaim')}</h2><p className="mt-1 text-quiet">{t('ivClaimHint')}</p></div>
      <label className="grid gap-2 font-medium">{t('ivClaimField')}<input className="field uppercase" value={code} onChange={(e) => setCode(e.target.value)} maxLength={12} autoComplete="off" required /></label>
      <ErrorNote code={error} /><button className={`btn justify-self-start ${code ? 'btn-main' : 'btn-line'}`} disabled={busy}>{t('ivClaimSend')}</button>
    </form>
  );
}

function Days({ v, onDone }: Props) {
  const { t } = useT();
  const { reload } = useMe();
  const { busy, error, run } = useAction();
  const [worker, setWorker] = useState('');
  const [given, setGiven] = useState(false);
  const tap = useRef<string | null>(null);
  const enough = v.points >= v.rules.pointsForDays;
  // The same id is sent again after a lost answer, so the points are spent once.
  const spend = (workerId?: string) => run(async () => { setGiven(false); tap.current ??= crypto.randomUUID(); onDone(await api<InvitesView>('POST', '/me/invites/days', { id: tap.current, ...(workerId ? { workerId } : {}) })); tap.current = null; setGiven(true); await reload(); });
  return (
    <section className="card grid gap-4"><div><h2 className="text-2xl">{t('ivPoints')}</h2><p className="font-display text-5xl font-bold">{v.points}</p></div>
      <p>{t('ivDaysHow', { points: v.rules.pointsForDays, days: v.rules.freeDays })}</p>{v.days > 0 && <p className="font-semibold">{t('ivDaysGot', { n: v.days })}</p>}
      {v.plansFree ? <p className="text-quiet">{t('ivPlansFree')}</p> : enough && <>
        {v.worker && <button className="btn btn-main justify-self-start" disabled={busy} onClick={() => void spend()}>{t('ivDaysTake', { points: v.rules.pointsForDays })}</button>}
        {v.hired.length ? <form method="post" className="grid gap-3" onSubmit={(e) => { e.preventDefault(); void spend(worker); }}><label className="grid gap-2 font-medium">{t('ivGift')}<select className="field" value={worker} onChange={(e) => { setWorker(e.target.value); tap.current = null; }} required><option value="" />{v.hired.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}</select></label><button className="btn btn-line justify-self-start" disabled={busy}>{t('ivGiftGive', { days: v.rules.freeDays })}</button></form> : !v.worker && <p className="text-quiet">{t('ivGiftNone')}</p>}</>}
      <ErrorNote code={error} /><p role="status" className={given ? 'font-semibold' : 'sr-only'}>{given && t('ivGiven')}</p>
    </section>
  );
}
