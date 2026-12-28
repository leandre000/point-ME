'use client';
import { INVITE_STATE_TEXT, nextInviteStep, type InvitesView } from '@pointme/shared';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { AccountTitle } from '@/components/back';
import { Icon } from '@/components/icon';
import { Share } from '@/components/profile';
import { ErrorNote, useAction, useApi, Waiting } from '@/components/ui';
import { api } from '@/lib/api';
import { useT } from '@/lib/i18n';

type On = Extract<InvitesView, { on: true }>;
type Props = { v: On; onDone: (v: InvitesView) => void };

export default function Invite() {
  const { t, date } = useT();
  const { data: v, setData, error, reload } = useApi<InvitesView>('/me/invites');
  if (!v) return <div className="mx-auto grid max-w-xl gap-5"><AccountTitle title="ivTitle" /><Waiting error={error} retry={reload} /></div>;
  if (!v.on) return <div className="mx-auto grid max-w-xl gap-5"><AccountTitle title="ivTitle" /><p>{t('ivOff')}</p></div>;
  return (
    <div className="mx-auto grid max-w-xl gap-5"><div><AccountTitle title="ivTitle" /><p className="mt-2 text-quiet">{t('ivIntro')}</p></div>
      {v.canClaim && <Claim v={v} onDone={setData} />}
      {v.invitedBy && <p className="font-semibold">{t('ivInvitedBy', { name: v.invitedBy })}</p>}
      <section className="card grid gap-4"><div><p className="text-sm text-quiet">{t('ivCode')}</p><p className="font-display text-4xl font-bold tracking-[.12em]">{v.code}</p></div><Share main label={t('ivShare')} text={t('ivShareText', { url: `${location.origin}/i/${v.code}` })} />
        <details className="group"><summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 font-semibold [&::-webkit-details-marker]:hidden">{t('ivHow')}<Icon name="caret" size={18} className="text-quiet transition-transform group-open:rotate-90" /></summary><ol className="ml-5 grid list-decimal gap-2"><li>{t('ivHow1')}</li><li>{t('ivHow2')}</li><li>{t('ivHow3')}</li></ol><p className="mt-3 text-sm text-quiet">{t('ivPrivacy')}</p></details></section>
      <Discount v={v} />
      <section className="card grid gap-3"><h2 className="text-2xl">{t('ivList')}</h2>
        {v.invites.length ? <ul className="divide-y divide-line">{v.invites.map((i) => <li key={i.id} className="py-3"><p className="font-semibold break-words">{i.name}</p><p className="text-sm text-quiet">{t(INVITE_STATE_TEXT[i.state])}. {date(i.joinedAt)}</p></li>)}</ul> : <p className="text-quiet">{t('ivEmpty')}</p>}</section>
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

/** How far the next discount is. The price itself is on the page of Gold. */
function Discount({ v }: { v: On }) {
  const { t } = useT();
  const next = nextInviteStep(v.steps, v.counted);
  const left = next ? next.invites - v.counted : 0;
  const goal = next ? t(left === 1 ? 'ivNextOne' : 'ivNext', { n: left, percent: next.percent }) : t('ivTop');
  return (
    <section className="card grid gap-4"><div><h2 className="text-2xl">{t('ivCount')}</h2><p className="text-sm text-quiet">{t('ivYear')}</p></div>
      <p className="font-display text-5xl font-bold">{v.counted}{next && <span className="text-2xl font-medium text-quiet"> / {next.invites}</span>}</p>
      <div role="progressbar" aria-label={t('ivCount')} aria-valuemin={0} aria-valuemax={next?.invites ?? v.counted} aria-valuenow={v.counted} aria-valuetext={goal} className="h-3 overflow-hidden rounded-full border border-edge bg-background"><div className="h-full rounded-full bg-accent" style={{ width: `${next ? (v.counted / next.invites) * 100 : 100}%` }} /></div>
      <p className="text-lg font-semibold">{goal}</p>{v.discount > 0 && <p>{t('ivNow', { percent: v.discount })}</p>}
      <details className="group"><summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 font-semibold [&::-webkit-details-marker]:hidden">{t('ivSteps')}<Icon name="caret" size={18} className="text-quiet transition-transform group-open:rotate-90" /></summary><ul className="ml-5 grid list-disc gap-2">{v.steps.map((s) => <li key={s.invites} className={v.counted >= s.invites ? 'font-semibold' : ''}>{t('ivStep', { n: s.invites, percent: s.percent })}</li>)}</ul></details>
      <Link href="/gold" className="btn btn-line justify-self-start">{t('gold')}</Link>
    </section>
  );
}
