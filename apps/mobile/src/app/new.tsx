import { CATEGORIES, formatRwf, space, type JobDraft, type JobView } from '@pointme/shared';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Button, Chip, Field, Notice, T } from '@/components/ui';
import { api } from '@/lib/api';
import { enablePush, locate } from '@/lib/device';
import { useAction } from '@/lib/hooks';
import { useSession } from '@/lib/session';

const WHEN = [['now', 'Right now'], ['today', 'Today'], ['flexible', 'In 3 days']] as const;
export default function NewJob() {
  const router = useRouter();
  const { t } = useSession();
  const from = useLocalSearchParams<{ lat?: string; lng?: string }>();
  const { busy, error, run } = useAction();
  const [text, setText] = useState('');
  const [draft, setDraft] = useState<JobDraft | null>(null);
  const [price, setPrice] = useState(0);
  const [area, setArea] = useState('');
  if (!draft) return (
    <ScrollView contentContainerStyle={{ padding: space.lg, gap: space.lg }} keyboardShouldPersistTaps="handled">
      <T v="title">{t('describe')}</T><Field label="Describe it in your own words" value={text} onChangeText={setText} multiline maxLength={500} style={{ minHeight: 140, textAlignVertical: 'top' }} placeholder="The kitchen pipe is leaking since this morning" autoFocus />
      {error && <Notice>{error.message}</Notice>}<Button title="Continue" busy={busy} disabled={text.trim().length < 5} onPress={() => void run(async () => { const d = await api<JobDraft>('POST', '/ai/draft-job', { text }); setDraft(d); setPrice(Math.round((d.priceMin + d.priceMax) / 1000) * 500); })} />
    </ScrollView>
  );
  const post = () => run(async () => {
    // Use a fresh fix when we can: the exact place matters once a worker is on the way.
    const here = await locate().catch((e: unknown) => { if (from.lat && from.lng) return { lat: Number(from.lat), lng: Number(from.lng) }; throw e; });
    const j = await api<JobView>('POST', '/jobs', { category: draft.category, title: draft.title, description: text, suggestedPrice: price, urgency: draft.urgency, area, ...here });
    void enablePush().catch(() => undefined);
    router.replace({ pathname: '/job/[id]', params: { id: j.id } });
  });
  return (
    <ScrollView contentContainerStyle={{ padding: space.lg, gap: space.lg }} keyboardShouldPersistTaps="handled">
      <T v="title">Check the details</T>{draft.safetyNote && <Notice>{draft.safetyNote}</Notice>}
      <Field label="Title" value={draft.title} onChangeText={(title) => setDraft({ ...draft, title })} maxLength={80} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>{CATEGORIES.map((c) => <Chip key={c.id} label={c.label.en} on={draft.category === c.id} onPress={() => setDraft({ ...draft, category: c.id })} />)}</View>
      <View style={{ flexDirection: 'row', gap: space.sm }}>{WHEN.map(([id, l]) => <Chip key={id} label={l} on={draft.urgency === id} onPress={() => setDraft({ ...draft, urgency: id })} />)}</View>
      <View style={{ gap: space.sm }}><T v="strong">{t('price')}</T><View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><Button title="- 500" tone="line" disabled={price <= 1000} onPress={() => setPrice(Math.max(1000, price - 500))} /><T v="title">{formatRwf(price)}</T><Button title="+ 500" tone="line" onPress={() => setPrice(price + 500)} /></View><T v="small">Starting guide: {formatRwf(draft.priceMin)} to {formatRwf(draft.priceMax)}. Workers can answer with their own price.</T></View>
      <Field label="Neighbourhood" value={area} onChangeText={setArea} placeholder="Kimironko" maxLength={80} />
      <T v="small">We use your current location. Only the worker you choose sees the exact place.</T>
      {error && <Notice>{error.message}</Notice>}<Button title={t('post')} tone="main" busy={busy} disabled={area.trim().length < 2 || draft.title.length < 5} onPress={() => void post()} />
    </ScrollView>
  );
}
