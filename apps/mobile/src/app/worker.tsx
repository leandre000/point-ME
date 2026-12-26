import { CATEGORIES, space, type CategoryId, type MeView } from '@pointme/shared';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { PlacePicker, type Spot } from '@/components/place';
import { NeedsContact } from '@/components/sign-in';
import { Button, Chip, ErrorNote, Form, Field, Notice, T } from '@/components/ui';
import { api } from '@/lib/api';
import { enablePush } from '@/lib/device';
import { useAction } from '@/lib/hooks';
import { useSession } from '@/lib/session';

export default function Page() { return <NeedsContact><WorkerSetup /></NeedsContact>; }

function WorkerSetup() {
  const router = useRouter();
  const { me, setMe, t, locale } = useSession();
  const w = me?.worker;
  const { busy, error, run } = useAction();
  const [headline, setHeadline] = useState(w?.headline ?? '');
  const [skills, setSkills] = useState<CategoryId[]>(w?.skills ?? []);
  const [radiusKm, setRadius] = useState(w?.radiusKm ?? 5);
  const [available, setAvailable] = useState(w?.isAvailable ?? true);
  const [spot, setSpot] = useState<Spot | null>(w ? { lat: w.lat, lng: w.lng } : null);
  const toggle = (id: CategoryId) => setSkills((s) => (s.includes(id) ? s.filter((x) => x !== id) : s.length < 5 ? [...s, id] : s));
  const save = () => run(async () => { setMe(await api<MeView>('PUT', '/me/worker', { headline, skills, radiusKm, isAvailable: available, ...spot })); void enablePush().catch(() => undefined); router.dismissTo('/'); });
  return (
    <Form contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: 60 }}><View style={{ gap: space.sm }}><T v="title">{t(w ? 'editWorker' : 'offerSkills')}</T>{w ? null : <T>{t('offerSkillsHint')}</T>}</View>
      <Field label={t('headline')} value={headline} onChangeText={setHeadline} placeholder={t('headlineHint')} maxLength={80} />
      <View style={{ gap: space.sm }}><T v="strong">{t('skills')}</T><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>{CATEGORIES.map((c) => <Chip key={c.id} label={c.label[locale]} icon={c.id} on={skills.includes(c.id)} onPress={() => toggle(c.id)} />)}</View></View>
      <PlacePicker label={t('base')} hint={t('baseHint')} value={spot} onChange={setSpot} />
      <View style={{ gap: space.sm }}><T v="strong">{t('travel')}</T><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>{[2, 5, 10, 20].map((n) => <Chip key={n} label={`${n} km`} on={radiusKm === n} onPress={() => setRadius(n)} />)}</View></View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}><Chip label={t('available')} on={available} onPress={() => setAvailable(true)} /><Chip label={t('unavailable')} on={!available} onPress={() => setAvailable(false)} /></View>
      {w?.idVerified ? null : <Notice tone="info">{t('idNeeded')}</Notice>}
      <ErrorNote code={error} /><Button title={t('save')} tone="main" busy={busy} disabled={headline.trim().length < 3 || !skills.length || !spot} onPress={() => void save()} />
    </Form>
  );
}
