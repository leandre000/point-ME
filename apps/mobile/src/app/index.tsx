import { Camera, Map, Marker } from '@maplibre/maplibre-react-native';
import { colors, formatRwf, KIGALI, radius, space, type JobView, type PersonView } from '@pointme/shared';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Chip, font, JobCard, Notice, T } from '@/components/ui';
import { useApi, useLive } from '@/lib/hooks';
import { locate } from '@/lib/device';
import { useSession } from '@/lib/session';

type Near = PersonView & { lat: number; lng: number };
export default function Home() {
  const router = useRouter();
  const { me, t } = useSession();
  const [working, setWorking] = useState(Boolean(me?.worker));
  const [here, setHere] = useState(me?.worker ?? KIGALI);
  const [geoError, setGeoError] = useState<string | null>(null);
  useEffect(() => { locate().then(setHere, (e: Error) => setGeoError(e.message)); }, []);
  const q = `lat=${here.lat}&lng=${here.lng}&radiusKm=${me?.worker?.radiusKm ?? 5}`;
  const mine = useApi<JobView[]>('/jobs/mine');
  const feed = useApi<JobView[]>(working && me?.worker ? `/jobs/nearby?${q}` : null);
  const workers = useApi<Near[]>(working ? null : `/workers/nearby?${q}`);
  const reload = () => { void mine.reload(); void feed.reload(); void workers.reload(); };
  useLive(reload);

  const active = (mine.data ?? []).filter((j) => ['open', 'matched', 'disputed'].includes(j.status) && (working ? j.role === 'worker' : j.role === 'client'));
  const jobs = working ? [...active, ...(feed.data ?? [])] : active;
  const pins = working ? (feed.data ?? []).map((j) => ({ id: j.id, lat: j.lat, lng: j.lng, label: formatRwf(j.suggestedPrice).replace('RWF ', '') })) : (workers.data ?? []).map((w) => ({ id: w.id, lat: w.lat, lng: w.lng, label: w.name.split(' ')[0] ?? '' }));
  return (
    <View style={{ flex: 1 }}>
      <Map style={{ flex: 1 }} mapStyle="https://tiles.openfreemap.org/styles/positron">
        <Camera center={[here.lng, here.lat]} zoom={13} />
        {pins.map((p) => <Marker key={p.id} id={p.id} lngLat={[p.lng, p.lat]} onPress={() => { if (working) router.push({ pathname: '/job/[id]', params: { id: p.id } }); }}><View style={s.pin}><Text style={{ fontFamily: font.bold, color: colors.pineDeep }}>{p.label}</Text></View></Marker>)}
      </Map>
      <SafeAreaView style={s.top} edges={['top']}>
        <View style={{ flexDirection: 'row', gap: space.sm, flex: 1 }}><Chip label={t('needHelp')} on={!working} onPress={() => setWorking(false)} /><Chip label={t('offerHelp')} on={working} onPress={() => (me?.worker ? setWorking(true) : router.push('/worker'))} /></View>
        <Pressable accessibilityRole="button" accessibilityLabel="Your profile" onPress={() => router.push('/profile')} style={s.me}><Text style={{ fontFamily: font.display, color: colors.hivis, fontSize: 17 }}>{me?.name.slice(0, 1)}</Text></Pressable>
      </SafeAreaView>
      <View style={s.sheet}>
        <FlatList data={jobs} keyExtractor={(j) => j.id} onRefresh={reload} refreshing={false} contentContainerStyle={{ gap: 12, padding: space.md, paddingBottom: space.xl }}
          ListHeaderComponent={<View style={{ gap: 12 }}>
            <T v="h2">{working ? `${feed.data?.length ?? 0} jobs near you` : workers.data?.length ? `${workers.data.length} skilled people near you` : t('describe')}</T>
            {working && me?.needsPlan ? <Notice tone="info">{t('planNeeded')}</Notice> : null}
            {geoError ? <Notice>{geoError}</Notice> : null}{mine.error ? <Notice>{mine.error}</Notice> : null}
            {!working && <Button title={t('describe')} tone="main" onPress={() => router.push({ pathname: '/new', params: { lat: String(here.lat), lng: String(here.lng) } })} />}
          </View>}
          ListEmptyComponent={working ? <T v="small">{t('noJobs')}. We will notify you when one appears.</T> : undefined}
          renderItem={({ item }) => <JobCard job={item} onPress={() => router.push({ pathname: '/job/[id]', params: { id: item.id } })} />} />
      </View>
    </View>
  );
}
const s = StyleSheet.create({
  top: { position: 'absolute', left: space.md, right: space.md, top: space.sm, flexDirection: 'row', alignItems: 'center' },
  me: { width: 46, height: 46, borderRadius: 23, backgroundColor: colors.pine, alignItems: 'center', justifyContent: 'center' },
  sheet: { height: '46%', marginTop: -radius.lg, backgroundColor: colors.mist, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, overflow: 'hidden' },
  pin: { backgroundColor: colors.hivis, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 6, borderWidth: 2, borderColor: colors.white },
});
