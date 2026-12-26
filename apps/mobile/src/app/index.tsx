import { Camera, Map, Marker } from '@maplibre/maplibre-react-native';
import { colors, formatRwf, getCategory, KIGALI, mayOffer, radius, space, type JobView, type PersonView, type WorkerNearView } from '@pointme/shared';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Icon } from '@/components/icon';
import { OfferBox } from '@/components/offer-box';
import { MAP_STYLE } from '@/components/place';
import { Button, Card, Chip, Empty, ErrorNote, Face, font, JobCard, Notice, Person, PhotoStrip, T, URGENCY, Waiting } from '@/components/ui';
import { JobVoice } from '@/components/voice';
import { locate } from '@/lib/device';
import { takeFirst } from '@/lib/first';
import { useApi, useLive } from '@/lib/hooks';
import { useSession } from '@/lib/session';
import { useSandbox } from '@/lib/site';

export default function Home() {
  const router = useRouter();
  const { me, t, locale, moment, reload: reloadMe } = useSession();
  const sandbox = useSandbox();
  const w = me?.worker;
  const [working, setWorking] = useState(Boolean(w));
  const [here, setHere] = useState<{ lat: number; lng: number }>(KIGALI);
  const [skipped, setSkipped] = useState<string[]>([]);
  // Someone who just joined said what they came for.
  useEffect(() => { const to = takeFirst(); if (to) router.push(to); }, [router]);
  // Asking for the position is optional here. Without it the map shows the middle of Kigali.
  useEffect(() => { locate().then(setHere).catch(() => undefined); }, []);
  const from = working && w ? w : here;
  const q = `lat=${from.lat}&lng=${from.lng}&radiusKm=${working && w ? w.radiusKm : 5}`;
  const mine = useApi<JobView[]>('/jobs/mine');
  const feed = useApi<JobView[]>(working && w?.isAvailable ? `/jobs/nearby?${q}` : null);
  const workers = useApi<WorkerNearView[]>(working ? null : `/workers/nearby?${q}`);
  const saved = useApi<PersonView[]>(working ? null : '/me/saved');
  const reload = () => { void mine.reload(); void saved.reload(); void feed.reload(); void workers.reload(); void reloadMe().catch(() => undefined); };
  useLive(reload);

  const active = (mine.data ?? []).filter((j) => ['open', 'matched', 'disputed'].includes(j.status) && (working ? j.role === 'worker' : j.role === 'client'));
  const fresh = (feed.data ?? []).filter((j) => !skipped.includes(j.id) && !j.offers.length);
  const waiting = (feed.data ?? []).filter((j) => j.offers.length);
  const top = fresh[0];
  const pins = working ? fresh.map((j) => ({ id: j.id, lat: j.lat, lng: j.lng, label: formatRwf(j.suggestedPrice).replace('RWF ', '') })) : (workers.data ?? []).map((x) => ({ id: x.id, lat: x.lat, lng: x.lng, label: x.name.split(' ')[0] ?? '' }));
  const open = (id: string) => router.push({ pathname: '/job/[id]', params: { id } });
  return (
    <View style={{ flex: 1 }}>
      <Map style={{ height: '38%' }} mapStyle={MAP_STYLE} logo={false} attributionPosition={{ bottom: radius.lg + 8, right: 8 }}>
        <Camera center={[from.lng, from.lat]} zoom={13} />
        {pins.map((p) => <Marker key={p.id} id={p.id} lngLat={[p.lng, p.lat]} onPress={() => { if (working) open(p.id); else router.push({ pathname: '/person/[id]', params: { id: p.id } }); }}><View style={s.pin}><Text style={{ fontFamily: font.bold, color: colors.pineDeep }}>{p.label}</Text></View></Marker>)}
      </Map>
      <SafeAreaView style={s.top} edges={['top']}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, flex: 1 }}><Chip label={t('needHelp')} on={!working} onPress={() => setWorking(false)} /><Chip label={t('offerHelp')} on={working} onPress={() => (w ? setWorking(true) : router.push('/worker'))} /></View>
        <Pressable accessibilityRole="button" accessibilityLabel={`${t('alerts')}: ${me?.unreadAlerts ?? 0}`} onPress={() => router.push('/alerts')} style={[s.round, { backgroundColor: colors.white }]}><Icon name={me?.unreadAlerts ? 'bellFill' : 'bell'} size={24} />{me?.unreadAlerts ? <View style={s.count}><Text style={{ fontFamily: font.bold, fontSize: 12, lineHeight: 16, color: colors.white }}>{me.unreadAlerts > 99 ? '99+' : me.unreadAlerts}</Text></View> : null}</Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={t('account')} onPress={() => router.push('/profile')} style={s.round}>{me ? <Face id={me.id} name={me.name} photo={me.photo} /> : null}</Pressable>
      </SafeAreaView>
      <ScrollView style={s.sheet} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={{ gap: space.md, padding: space.md, paddingBottom: space.xl }} refreshControl={<RefreshControl refreshing={false} onRefresh={reload} />}>
        {sandbox ? <Notice tone="info">{t('sandbox')}</Notice> : null}
        {working ? <>
          {active.map((j) => <JobCard key={j.id} job={j} onPress={() => open(j.id)} />)}
          {/* Status only: plans are not sold or linked from the app. See docs/technical/payments.md */}
          {me?.needsPlan ? <Notice tone="info">{t('planNeededApp')}</Notice> : null}
          {w?.skills.some((s) => !mayOffer(s, w)) ? <Notice tone="info">{t('idNeeded')}</Notice> : null}
          <T v="h2">{t('jobsNear')}</T>
          {w && !w.isAvailable ? <><T>{t('unavailable')}</T><Button title={t('editWorker')} tone="line" onPress={() => router.push('/worker')} /></> : null}
          {w?.isAvailable && !feed.data ? <Waiting error={feed.error} retry={feed.reload} /> : <ErrorNote code={feed.error} />}
          {top ? <Card key={top.id} style={{ gap: space.md }}>
            <View style={{ gap: space.xs }}>{top.askedForMe ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Icon name="starFill" size={18} color={colors.moss} /><T v="strong">{t('askedYou')}</T></View> : null}<T v="small">{getCategory(top.category).label[locale]}. {top.area}{top.distanceKm === null ? '' : `, ${t('kmAway', { km: top.distanceKm })}`}</T><T v="title">{top.title}</T><T v="strong">{top.startsAt ? t('startsOn', { when: moment(top.startsAt) }) : t(URGENCY[top.urgency])}</T><T v="price" style={{ fontSize: 34, lineHeight: 40 }}>{formatRwf(top.suggestedPrice)}</T>{top.description && top.description !== top.title ? <T>{top.description}</T> : null}</View>
            <JobVoice key={top.id} job={top} />
            <PhotoStrip jobId={top.id} photos={top.photos} />
            {me?.needsPlan ? <Button title={t('skip')} tone="line" onPress={() => setSkipped([...skipped, top.id])} /> : <OfferBox job={top} onSent={() => void feed.reload()} onSkip={() => setSkipped([...skipped, top.id])} />}
          </Card> : feed.data ? <Empty title={t('noJobs')}>{t('noJobsHint')}</Empty> : null}
          {waiting.length ? <><T v="h2">{t('yourOffer')}</T>{waiting.map((j) => <JobCard key={j.id} job={j} onPress={() => open(j.id)} />)}</> : null}
        </> : <>
          <T v="h2">{t('describe')}</T>
          <T v="small">{workers.data ? (workers.data.length ? t('peopleNear', { n: workers.data.length }) : t('noPeopleNear')) : t('sayIt')}</T>
          <Button title={t('getHelpNow')} tone="main" onPress={() => router.push('/new')} />
          {mine.data ? <ErrorNote code={mine.error} /> : <Waiting error={mine.error} retry={mine.reload} />}
          {active.map((j) => <JobCard key={j.id} job={j} onPress={() => open(j.id)} />)}
          {mine.data && !active.length ? <Empty title={t('noJobsYet')}>{t('noJobsYetHint')}</Empty> : null}
          {saved.data?.length ? <><T v="h2">{t('savedWorkers')}</T>{saved.data.map((p) => <Card key={p.id}><Person p={p} onPress={() => router.push({ pathname: '/person/[id]', params: { id: p.id } })} /><Button title={t('askAgain', { name: p.name })} tone="line" onPress={() => router.push({ pathname: '/new', params: { ask: p.id } })} /></Card>)}</> : null}
        </>}
      </ScrollView>
    </View>
  );
}
const s = StyleSheet.create({
  top: { position: 'absolute', left: space.md, right: space.md, top: space.sm, flexDirection: 'row', alignItems: 'center', gap: space.sm },
  round: { width: 46, height: 46, borderRadius: 23, backgroundColor: colors.pine, alignItems: 'center', justifyContent: 'center' },
  count: { position: 'absolute', top: -2, right: -4, minWidth: 20, borderRadius: 10, paddingHorizontal: 5, paddingVertical: 2, alignItems: 'center', backgroundColor: colors.signalInk },
  sheet: { flex: 1, marginTop: -radius.lg, backgroundColor: colors.mist, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg },
  pin: { backgroundColor: colors.hivis, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 6, borderWidth: 2, borderColor: colors.white },
});
