'use client';
import { checkNeeded, fromKigali, getCategory, hoursText, MAX_CHECK_DAYS, momentText, toCheck, toKigali, type PlaceView, type VerificationView } from '@pointme/shared';
import Link from 'next/link';
import { useState } from 'react';
import { AccountTitle } from '@/components/back';
import { Icon } from '@/components/icon';
import { ErrorNote, Notice, useAction, useApi, Waiting } from '@/components/ui';
import { api } from '@/lib/api';
import { useT } from '@/lib/i18n';
import { useMe } from '@/lib/me';

const STATUS = { none: 'checkNone', requested: 'checkRequested', booked: 'checkBooked', checked: 'checkChecked' } as const;

export default function Verify() {
  const { t, locale } = useT();
  const { me } = useMe();
  const { data, setData, error, reload } = useApi<VerificationView>('/me/verification', 60_000);
  const { busy, error: failed, run } = useAction();
  const [asking, setAsking] = useState(false);
  const w = me.worker;
  if (!w) return <div className="mx-auto grid max-w-xl gap-4"><AccountTitle title="getVerified" /><p>{t('workerFirst')}</p><Link className="btn btn-main justify-self-start" href="/app/work/profile">{t('offerSkills')}</Link></div>;
  const need = toCheck(w);
  const licences = need.filter((s) => getCategory(s).needs === 'licence' && !w.licences.includes(s));
  const names = (list: typeof need) => list.map((s) => getCategory(s).label[locale]).join(', ');
  const cancel = () => { if (confirm(t('confirmCancelCheck'))) void run(async () => setData(await api<VerificationView>('DELETE', '/me/verification'))); };
  const r = data?.request;
  return (
    <div className="mx-auto grid max-w-xl gap-5"><AccountTitle title="getVerified" />
      <section className="card grid gap-3" aria-live="polite"><h2 className="text-2xl">{t('verifyStatus')}</h2>
        {!data ? <Waiting error={error} retry={reload} /> : <>
          <p className="tag justify-self-start bg-tint text-ink">{data.status === 'checked' && <Icon name="check" size={18} />}{t(STATUS[data.status])}</p>
          {data.status === 'requested' && <p>{t('checkRequestedHint', { when: momentText(locale, r!.wantedAt) })}</p>}
          {data.status === 'booked' && <><p className="font-display text-2xl font-bold">{momentText(locale, r!.meetAt!)}</p><p>{r!.place}</p></>}
          {data.status === 'checked' && <p>{t('checkCheckedHint')}</p>}
          <ErrorNote code={failed} />
          {data.status !== 'checked' && (asking ? <Ask data={data} onSent={(v) => { setData(v); setAsking(false); }} onClose={() => setAsking(false)} />
            : <div className="flex flex-wrap gap-3"><button className={`btn ${r ? 'btn-line' : 'btn-main'}`} onClick={() => setAsking(true)}>{t(r ? 'changeTime' : 'askTime')}</button>{r && <button className="btn btn-line text-urgent" disabled={busy} onClick={cancel}>{t('cancelRequest')}</button>}</div>)}
        </>}
      </section>
      {data?.status !== 'checked' && <>
        <section className="card grid gap-2"><h2 className="text-2xl">{t('verifyWhy')}</h2><p>{t('verifyWhyText')}</p></section>
        <section className="card grid gap-2"><h2 className="text-2xl">{t('verifyServices')}</h2>
          {need.length ? <ul className="divide-y divide-line">{need.map((s) => <li key={s} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-3"><Icon name={s} className="text-accent" /><span className="grow font-semibold">{getCategory(s).label[locale]}</span><span className="min-w-0 text-sm text-quiet">{t(getCategory(s).needs === 'licence' && checkNeeded(s, w) ? 'needsLicence' : 'needsId')}</span></li>)}</ul> : <p>{t('verifyNoService')}</p>}</section>
        <section className="card grid gap-2"><h2 className="text-2xl">{t('verifyBring')}</h2>
          <ul className="grid gap-2">{!w.idVerified && <li className="flex items-center gap-3"><Icon name="idCard" className="text-accent" />{t('bringId')}</li>}{licences.length > 0 && <li className="flex items-center gap-3"><Icon name="idCard" className="text-accent" />{t('bringLicence', { services: names(licences) })}</li>}</ul><p className="text-sm text-quiet">{t('verifyNoCopy')}</p></section>
        {data && <section className="card grid gap-2"><h2 className="text-2xl">{t('verifyWhere')}</h2>{data.places.length ? <ul className="divide-y divide-line">{data.places.map((p) => <li key={p.id} className="py-3"><Where p={p} /></li>)}</ul> : <p>{t('verifyNoPlace')}</p>}</section>}
      </>}
    </div>
  );
}

function Where({ p }: { p: PlaceView }) {
  const { locale } = useT();
  return <><strong>{p.name}</strong>, {p.area}{p.directions && <span className="block">{p.directions}</span>}<span className="block text-sm text-quiet">{hoursText(locale, p)}</span></>;
}

function Ask({ data, onSent, onClose }: { data: VerificationView; onSent: (v: VerificationView) => void; onClose: () => void }) {
  const { t } = useT();
  const { busy, error, run } = useAction();
  const [when, setWhen] = useState('');
  const [place, setPlace] = useState(data.request?.placeId ?? data.places[0]?.id ?? '');
  const [wish, setWish] = useState(data.request?.wish ?? '');
  const send = () => run(async () => onSent(await api<VerificationView>('POST', '/me/verification', { wantedAt: fromKigali(when), wish, ...(place ? { placeId: place } : {}) })));
  return (
    <form method="post" className="grid gap-4" onSubmit={(e) => { e.preventDefault(); void send(); }}>
      <label className="grid gap-2 font-medium">{t('whenSuits')}<input className="field" type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} min={toKigali(new Date(Date.now() + 3_600_000))} max={toKigali(new Date(Date.now() + (MAX_CHECK_DAYS * 24 - 1) * 3_600_000))} required /></label>
      {data.places.length > 0 && <fieldset className="grid gap-1"><legend className="mb-2 font-medium">{t('whichPlace')}</legend>{data.places.map((p) => <label key={p.id} className="flex min-h-11 items-start gap-3 py-2"><input type="radio" name="place" className="mt-1 size-5 accent-accent" checked={place === p.id} onChange={() => setPlace(p.id)} /><span><Where p={p} /></span></label>)}<label className="flex min-h-11 items-center gap-3"><input type="radio" name="place" className="size-5 accent-accent" checked={!place} onChange={() => setPlace('')} />{t('otherPlace')}</label></fieldset>}
      {!place && <label className="grid gap-2 font-medium">{t('placeWish')}<input className="field" value={wish} onChange={(e) => setWish(e.target.value)} maxLength={200} required /></label>}
      {!data.places.length && <Notice tone="info">{t('verifyNoPlace')}</Notice>}
      <ErrorNote code={error} />
      <div className="flex flex-wrap gap-3"><button className="btn btn-main" disabled={busy}>{t('sendRequest')}</button><button type="button" className="btn btn-line" onClick={onClose}>{t('goBack')}</button></div>
    </form>
  );
}
