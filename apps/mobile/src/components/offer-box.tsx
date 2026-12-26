import { formatRwf, minutesUntil, space, type JobView } from '@pointme/shared';
import { useState } from 'react';
import { View } from 'react-native';
import { api } from '@/lib/api';
import { useAction } from '@/lib/hooks';
import { useSession } from '@/lib/session';
import { Button, Chip, ErrorNote, Field, PriceStepper, T } from './ui';

const ETAS = [15, 30, 60, 120, 480, 1440];
/** Accept the client's price in one tap, or name another. Sending again updates the offer. */
export function OfferBox({ job, onSent, onSkip }: { job: JobView; onSent: (j: JobView) => void; onSkip?: () => void }) {
  const mine = job.offers[0];
  const { t, eta: etaLabel } = useSession();
  const { busy, error, run } = useAction();
  const [own, setOwn] = useState(Boolean(mine));
  const [price, setPrice] = useState(mine?.price ?? job.suggestedPrice);
  const [eta, setEta] = useState(mine?.etaMinutes ?? 30);
  const [message, setMessage] = useState(mine?.message ?? '');
  const send = (amount: number) => run(async () => onSent(await api<JobView>('POST', `/jobs/${job.id}/offers`, { price: amount, etaMinutes: job.startsAt ? minutesUntil(job.startsAt) : eta, message })));
  return (
    <View style={{ gap: space.md }}>
      {job.startsAt ? null : <View style={{ gap: space.sm }}><T v="strong">{t('whenArrive')}</T><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>{[...new Set([...ETAS, eta])].map((m) => <Chip key={m} label={etaLabel(m)} on={eta === m} onPress={() => setEta(m)} />)}</View></View>}
      {own ? <><PriceStepper label={t('price')} value={price} onChange={setPrice} /><T v="small">{t('noCommission', { price: formatRwf(price) })}</T><Field label={`${t('message')} (${t('optional')})`} value={message} onChangeText={setMessage} maxLength={300} multiline /></> : null}
      <ErrorNote code={error} />
      <Button title={own ? t(mine ? 'updateOffer' : 'sendOffer') : t('accept', { price: formatRwf(job.suggestedPrice) })} tone="main" busy={busy} disabled={own && price < 1000} onPress={() => void send(own ? price : job.suggestedPrice)} />
      {mine ? null : <View style={{ flexDirection: 'row', gap: space.sm }}><Button style={{ flex: 1 }} title={t(own ? 'back' : 'otherPrice')} tone="line" onPress={() => setOwn(!own)} />{onSkip ? <Button style={{ flex: 1 }} title={t('skip')} tone="line" onPress={onSkip} /> : null}</View>}
    </View>
  );
}
