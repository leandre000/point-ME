import { CATEGORIES, space, type CategoryId, type MeView } from '@pointme/shared';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Button, Chip, Field, Notice, T } from '@/components/ui';
import { api } from '@/lib/api';
import { enablePush, locate } from '@/lib/device';
import { useAction } from '@/lib/hooks';
import { useSession } from '@/lib/session';

export default function WorkerSetup() {
  const router = useRouter();
  const { me, setMe } = useSession();
  const { busy, error, run } = useAction();
  const [headline, setHeadline] = useState(me?.worker?.headline ?? '');
  const [skills, setSkills] = useState<CategoryId[]>(me?.worker?.skills ?? []);
  const [radiusKm, setRadius] = useState(me?.worker?.radiusKm ?? 5);
  const [available, setAvailable] = useState(me?.worker?.isAvailable ?? true);
  const toggle = (id: CategoryId) => setSkills((s) => (s.includes(id) ? s.filter((x) => x !== id) : s.length < 5 ? [...s, id] : s));
  const save = () => run(async () => { const here = await locate(); setMe(await api<MeView>('PUT', '/me/worker', { headline, skills, radiusKm, isAvailable: available, ...here })); void enablePush().catch(() => undefined); router.dismissTo('/'); });
  return (
    <ScrollView contentContainerStyle={{ padding: space.lg, gap: space.lg }} keyboardShouldPersistTaps="handled"><T v="title">Offer your skills</T><T>Two free jobs to start. You keep everything you earn.</T>
      <Field label="What do you do best?" value={headline} onChangeText={setHeadline} placeholder="Pipes, taps and water heaters" maxLength={80} />
      <View style={{ gap: space.sm }}><T v="strong">Your skills (up to 5)</T><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>{CATEGORIES.filter((c) => c.id !== 'other').map((c) => <Chip key={c.id} label={c.label.en} on={skills.includes(c.id)} onPress={() => toggle(c.id)} />)}</View></View>
      <View style={{ gap: space.sm }}><T v="strong">How far will you travel?</T><View style={{ flexDirection: 'row', gap: space.sm }}>{[2, 5, 10, 20].map((n) => <Chip key={n} label={`${n} km`} on={radiusKm === n} onPress={() => setRadius(n)} />)}</View></View>
      <Chip label={available ? 'Available for jobs' : 'Not available now'} on={available} onPress={() => setAvailable(!available)} />
      <Notice tone="info">Plumbing, electrical and cleaning jobs need an ID check in person before you can send offers.</Notice>
      {error && <Notice>{error.message}</Notice>}<Button title="Save" tone="main" busy={busy} disabled={headline.trim().length < 3 || !skills.length} onPress={() => void save()} />
    </ScrollView>
  );
}
