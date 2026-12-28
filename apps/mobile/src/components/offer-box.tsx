import { checkNeeded, formatRwf, minutesUntil, priceParts, space, type JobView } from '@pointme/shared';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { api } from '@/lib/api';
import { useAction } from '@/lib/hooks';
import { useColors } from '@/lib/look';
import { useSession } from '@/lib/session';
import { IdNotice } from './id-notice';
import { Button, Chip, ErrorNote, Field, PriceStepper, T } from './ui';

const ETAS = [15, 30, 60, 120, 480, 1440];
/** Accept the client's price in one tap, or name another. Sending again updates the offer. */
export function OfferBox({ job, onSent, onSkip }: { job: JobView; onSent: (j: JobView) => void; onSkip?: () => void }) {
  const c = useColors();
  const mine = job.offers[0];
  const { t, me, reload, eta: etaLabel } = useSession();
  const waits = Boolean(me?.worker && checkNeeded(job.category, me.worker));
  useEffect(() => { if (waits) void reload().catch(() => undefined); }, [waits]); // Staff may have checked it since the app was opened.
  const { busy, error, run } = useAction();
  const [own, setOwn] = useState(Boolean(mine));
  const [price, setPrice] = useState(mine?.price ?? job.suggestedPrice);
  const [materials, setMaterials] = useState(mine?.materials ?? 0);
  const parts = priceParts({ price, materials });
  const tooMuch = materials > 0 && materials >= price;
  const [eta, setEta] = useState(mine?.etaMinutes ?? 30);
  const [message, setMessage] = useState(mine?.message ?? '');
  const send = (amount: number) => run(async () => onSent(await api<JobView>('POST', `/jobs/${job.id}/offers`, { price: amount, materials: own ? materials : 0, etaMinutes: job.startsAt ? minutesUntil(job.startsAt) : eta, message })));
  // The server would refuse this offer, so say it before anything is typed.
  if (waits && me?.worker) return <View style={{ gap: space.sm }}><IdNotice services={[job.category]} idSeen={me.worker.idVerified} />{onSkip ? <Button title={t('skip')} tone="line" onPress={onSkip} /> : null}</View>;
  return (
    <View style={{ gap: space.md }}>
      {job.startsAt ? null : <View style={{ gap: space.sm }}><T v="strong">{t('whenArrive')}</T><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>{[...new Set([...ETAS, eta])].map((m) => <Chip key={m} label={etaLabel(m)} on={eta === m} onPress={() => setEta(m)} />)}</View></View>}
      {own ? <><PriceStepper label={t('price')} value={price} onChange={setPrice} /><T v="small">{t('noCommission', { price: formatRwf(price) })}</T><Field label={`${t('materials')} (${t('optional')})`} value={materials ? String(materials) : ''} onChangeText={(v) => setMaterials(Math.min(2_000_000, Number(v.replace(/\D/g, ''))))} keyboardType="number-pad" />{parts ? <T v="small" style={tooMuch ? { color: c.urgent } : undefined}>{tooMuch ? t('materialsTooMuch') : t('priceParts', parts)}</T> : null}<Field label={`${t('message')} (${t('optional')})`} value={message} onChangeText={setMessage} maxLength={300} multiline /></> : null}
      <ErrorNote code={error} />
      <Button title={own ? t(mine ? 'updateOffer' : 'sendOffer') : t('accept', { price: formatRwf(job.suggestedPrice) })} tone="main" busy={busy} disabled={own && (price < 1000 || tooMuch)} onPress={() => void send(own ? price : job.suggestedPrice)} />
      {mine ? null : <View style={{ flexDirection: 'row', gap: space.sm }}><Button style={{ flex: 1 }} title={t(own ? 'back' : 'otherPrice')} tone="line" onPress={() => setOwn(!own)} />{onSkip ? <Button style={{ flex: 1 }} title={t('skip')} tone="line" onPress={onSkip} /> : null}</View>}
    </View>
  );
}
