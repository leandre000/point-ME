import { dayName, MAX_SKILLS, space, toCheck, type CategoryId, type HoursView, type MeView } from '@pointme/shared';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, Switch, View } from 'react-native';
import { Icon } from '@/components/icon';
import { IdNotice } from '@/components/id-notice';
import { PlacePicker, type Spot } from '@/components/place';
import { NeedsContact } from '@/components/sign-in';
import { ServicePicker } from '@/components/service-picker';
import { Button, Chip, ErrorNote, Form, Field, Notice, T } from '@/components/ui';
import { api } from '@/lib/api';
import { enablePush } from '@/lib/device';
import { useAction } from '@/lib/hooks';
import { useColors } from '@/lib/look';
import { useSession } from '@/lib/session';

export default function Page() { return <NeedsContact><WorkerSetup /></NeedsContact>; }

function WorkerSetup() {
  const router = useRouter();
  const { me, setMe, t } = useSession();
  const w = me?.worker;
  const { busy, error, run } = useAction();
  const [headline, setHeadline] = useState(w?.headline ?? '');
  const [skills, setSkills] = useState<CategoryId[]>(w?.skills ?? []);
  const [radiusKm, setRadius] = useState(w?.radiusKm ?? 5);
  const [available, setAvailable] = useState(w?.isAvailable ?? true);
  const [spot, setSpot] = useState<Spot | null>(w ? { lat: w.lat, lng: w.lng } : null);
  const [hours, setHours] = useState<HoursView | null>(w?.hours ?? null);
  const toggle = (id: CategoryId) => setSkills((s) => (s.includes(id) ? s.filter((x) => x !== id) : s.length < MAX_SKILLS ? [...s, id] : s));
  const save = () => run(async () => { setMe(await api<MeView>('PUT', '/me/worker', { headline, skills, radiusKm, isAvailable: available, hours, ...spot })); void enablePush().catch(() => undefined); router.dismissTo('/'); });
  return (
    <Form contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: 60 }}><View style={{ gap: space.sm }}><T v="title">{t(w ? 'editWorker' : 'offerSkills')}</T>{w ? null : <T>{t('offerSkillsHint')}</T>}</View>
      <Field label={t('headline')} value={headline} onChangeText={setHeadline} placeholder={t('headlineHint')} maxLength={80} />
      <View style={{ gap: space.sm }}><T v="strong">{t('skills', { n: MAX_SKILLS })}</T><ServicePicker needs chosen={skills} onPick={toggle} /></View>
      <PlacePicker label={t('base')} hint={t('baseHint')} value={spot} onChange={setSpot} />
      <View style={{ gap: space.sm }}><T v="strong">{t('travel')}</T><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>{[2, 5, 10, 20].map((n) => <Chip key={n} label={`${n} km`} on={radiusKm === n} onPress={() => setRadius(n)} />)}</View></View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}><Chip label={t('available')} on={available} onPress={() => setAvailable(true)} /><Chip label={t('unavailable')} on={!available} onPress={() => setAvailable(false)} /></View>
      <WorkingHours value={hours} onChange={setHours} />
      <IdNotice idSeen={w?.idVerified ?? false} services={toCheck({ skills, idVerified: w?.idVerified ?? false, licences: w?.licences ?? [] })} />
      <ErrorNote code={error} /><Button title={t('save')} tone="main" busy={busy} disabled={(hours !== null && hours.opensAt >= hours.closesAt) || headline.trim().length < 3 || !skills.length || !spot} onPress={() => void save()} />
    </Form>
  );
}

const USUAL: HoursView = { days: [1, 2, 3, 4, 5, 6], opensAt: '08:00', closesAt: '18:00' };
function WorkingHours({ value: h, onChange }: { value: HoursView | null; onChange: (h: HoursView | null) => void }) {
  const c = useColors();
  const { t, locale } = useSession();
  const day = (d: number) => { const days = h!.days.includes(d) ? h!.days.filter((x) => x !== d) : [...h!.days, d]; if (days.length) onChange({ ...h!, days: days.toSorted((a, b) => a - b) }); };
  return (
    <View style={{ gap: space.sm }}><T v="strong">{t('workingHours')} ({t('optional')})</T>
      <View style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: space.md }}><T style={{ flex: 1 }}>{t('showHours')}</T><Switch accessibilityLabel={t('showHours')} value={Boolean(h)} trackColor={{ false: c.edge, true: c.accent }} thumbColor={c.surface} onValueChange={(on) => onChange(on ? USUAL : null)} /></View>
      {h ? <><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>{[1, 2, 3, 4, 5, 6, 7].map((d) => <Chip key={d} label={dayName(locale, d)} on={h.days.includes(d)} onPress={() => day(d)} />)}</View>
        <Clock label={t('opensAt')} value={h.opensAt} onChange={(opensAt) => onChange({ ...h, opensAt })} /><Clock label={t('closesAt')} value={h.closesAt} onChange={(closesAt) => onChange({ ...h, closesAt })} /></> : null}
      <T v="small">{t('hoursHint')}</T></View>
  );
}
/** Half an hour at a time, from 00:00 to 23:30. Easier with a thumb than typing, and it cannot hold a wrong time. */
function Clock({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const c = useColors();
  const at = Number(value.slice(0, 2)) * 60 + Number(value.slice(3));
  const step = (by: number) => { const m = Math.min(1410, Math.max(0, at + by)); onChange(`${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`); };
  const button = (icon: 'minus' | 'plus', by: number) => <Pressable accessibilityRole="button" accessibilityLabel={`${label} ${value}: ${by > 0 ? '+' : ''}${by}`} onPress={() => step(by)} style={({ pressed }) => ({ width: 48, height: 48, borderRadius: 24, borderWidth: 1, borderColor: c.edge, backgroundColor: pressed ? c.tint : c.surface, alignItems: 'center', justifyContent: 'center' })}><Icon name={icon} /></Pressable>;
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><T v="strong" style={{ flex: 1 }}>{label}</T>{button('minus', -30)}<T v="h2" live>{value}</T>{button('plus', 30)}</View>;
}
