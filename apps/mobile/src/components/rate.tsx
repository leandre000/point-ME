import { RATE_LOW, type AppRatingView } from '@pointme/shared';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Switch, View } from 'react-native';
import { Button, Card, ErrorNote, Field, Stars, T } from '@/components/ui';
import { api } from '@/lib/api';
import { useAction } from '@/lib/hooks';
import { useColors } from '@/lib/look';
import { useSession } from '@/lib/session';

/** Stars for PointMe itself, with the way to support first for somebody who is not happy. */
export function RateForm({ now, onLater }: { now: AppRatingView['mine']; onLater?: () => void }) {
  const { t } = useSession();
  const router = useRouter();
  const c = useColors();
  const { busy, error, run } = useAction();
  const [v, setV] = useState(now ?? { stars: 0, comment: '', share: false });
  const [done, setDone] = useState(false);
  if (done) return (
    <Card style={{ gap: 12 }}><T v="strong" live>{t('rateThanks')}</T>
      {v.stars <= RATE_LOW ? <><T>{t('rateLow')}</T><Button title={t('contactSupport')} icon="chat" tone="main" onPress={() => router.push('/contact')} /></> : null}
      <Button title={t('change')} tone="line" onPress={() => setDone(false)} /></Card>
  );
  const words = Boolean(v.comment.trim());
  return (
    <Card style={{ gap: 16 }}><T v="h2">{t('rateAsk')}</T>
      <Stars value={v.stars} label={(n) => t('starsOf', { n })} onChange={(stars) => setV({ ...v, stars })} />
      {v.stars ? <Field label={`${t('comment')} (${t('optional')})`} value={v.comment} onChangeText={(comment) => setV({ ...v, comment })} multiline maxLength={500} /> : null}
      {v.stars && words ? <View style={{ minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 16 }}><T style={{ flex: 1 }}>{t('rateShare')}</T><Switch accessibilityLabel={t('rateShare')} value={v.share} trackColor={{ false: c.edge, true: c.accent }} onValueChange={(share) => setV({ ...v, share })} /></View> : null}
      <ErrorNote code={error} />
      <Button title={t(now ? 'save' : 'send')} tone="main" busy={busy} disabled={!v.stars} onPress={() => void run(async () => { await api('PUT', '/me/rating', { ...v, share: v.share && words }); setDone(true); })} />
      {onLater ? <Button title={t('notNow')} tone="line" onPress={onLater} /> : null}
    </Card>
  );
}

/** Asked on the first screen only, after a finished job. The server says when, at most once in 60 days. */
export function AskRating() {
  const [ask, setAsk] = useState(false);
  useEffect(() => { let here = true; api<{ ask: boolean }>('POST', '/me/rating/ask', {}).then((x) => { if (here) setAsk(x.ask); }).catch(() => undefined); return () => { here = false; }; }, []);
  return ask ? <RateForm now={null} onLater={() => setAsk(false)} /> : null;
}
