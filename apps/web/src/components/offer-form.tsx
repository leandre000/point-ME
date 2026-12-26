'use client';
import { etaText, formatRwf, minutesUntil, type JobView } from '@pointme/shared';
import { useState } from 'react';
import { api } from '@/lib/api';
import { useT } from '@/lib/i18n';
import { ErrorNote, PriceStepper, useAction } from './ui';

const ETAS = [15, 30, 60, 120, 240, 480, 1440, 2880];
/** One form for "accept your price" and "name another price". Sending again updates the offer. */
export function OfferForm({ job, onSent, onClose }: { job: JobView; onSent: (j: JobView) => void; onClose?: () => void }) {
  const mine = job.offers[0];
  const { t, locale } = useT();
  const { busy, error, run } = useAction();
  const [price, setPrice] = useState(mine?.price ?? job.suggestedPrice);
  const [eta, setEta] = useState(mine?.etaMinutes ?? 30);
  const [message, setMessage] = useState(mine?.message ?? '');
  return (
    <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); void run(async () => onSent(await api<JobView>('POST', `/jobs/${job.id}/offers`, { price, etaMinutes: job.startsAt ? minutesUntil(job.startsAt) : eta, message }))); }}>
      <div className="grid gap-2"><p className="font-medium">{t('price')}</p><PriceStepper label={t('price')} value={price} onChange={setPrice} /><p className="text-sm text-slate">{t('clientSuggests', { price: formatRwf(job.suggestedPrice) })}. {t('noCommission', { price: formatRwf(price) })}</p></div>
      {!job.startsAt && <label className="grid gap-2 font-medium">{t('whenArrive')}<select className="field" value={eta} onChange={(e) => setEta(Number(e.target.value))}>{[...new Set([...ETAS, eta])].toSorted((a, b) => a - b).map((m) => <option key={m} value={m}>{etaText(locale, m)}</option>)}</select></label>}
      <label className="grid gap-2 font-medium"><span>{t('message')} <span className="font-normal text-slate">({t('optional')})</span></span><textarea className="field" value={message} onChange={(e) => setMessage(e.target.value)} maxLength={300} /></label>
      <ErrorNote code={error} />
      <div className="flex flex-wrap gap-3"><button className="btn btn-main grow" disabled={busy}>{mine ? t('updateOffer') : t('sendOffer')}</button>{onClose && <button type="button" className="btn btn-line" onClick={onClose}>{t('back')}</button>}</div>
    </form>
  );
}
