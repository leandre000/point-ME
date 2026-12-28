import { Camera, Map, Marker } from '@maplibre/maplibre-react-native';
import { CATEGORIES, formatRwf, getCategory, KIGALI, radius, space, toCheck, type JobView, type PersonView, type WorkerNearView } from '@pointme/shared';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Icon } from '@/components/icon';
import { IdNotice } from '@/components/id-notice';
import { JobFilters, type Filters } from '@/components/job-filters';
import { OfferBox } from '@/components/offer-box';
import { SaveJob } from '@/components/save-job';
import { useMapStyle } from '@/components/place';
import { Button, Card, Empty, ErrorNote, font, Heading, JobCard, Notice, Person, PhotoStrip, ServiceTile, Switcher, T, URGENCY, Waiting } from '@/components/ui';
import { JobVoice } from '@/components/voice';
import { locate } from '@/lib/device';
import { takeFirst } from '@/lib/first';
import { useApi, useLive } from '@/lib/hooks';
import { useColors } from '@/lib/look';
import { useSession } from '@/lib/session';
import { useSandbox } from '@/lib/site';

/** The six most asked for. Every other service is one tap further. */
const TILES = CATEGORIES.filter((x) => x.common).slice(0, 6);

export default function Home() {
  const router = useRouter();
  const { me, t, locale, moment, reload: reloadMe } = useSession();
  const sandbox = useSandbox();
  const c = useColors();
  const mapStyle = useMapStyle();
  const w = me?.worker;
  const [working, setWorking] = useState(Boolean(w));
  const [here, setHere] = useState<{ lat: number; lng: number }>(KIGALI);
  const [filters, setFilters] = useState<Filters>({});
  const [skipped, setSkipped] = useState<string[]>([]);
  // Someone who just joined said what they came for.
  useEffect(() => { const to = takeFirst(); if (to) router.push(to); }, [router]);
  // Asking for the position is optional here. Without it the map shows the middle of Kigali.
  useEffect(() => { locate().then(setHere).catch(() => undefined); }, []);
  const from = working && w ? w : here;
  const q = `lat=${from.lat}&lng=${from.lng}&radiusKm=${working && w ? filters.km ?? w.radiusKm : 5}`;
  const narrow = `${filters.service ? `&category=${filters.service}` : ''}${filters.when ? `&when=${filters.when}` : ''}`;
  const mine = useApi<JobView[]>('/jobs/mine');
  const feed = useApi<JobView[]>(working && w?.isAvailable ? `/jobs/nearby?${q}${narrow}` : null);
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
  const map = <View style={{ height: 200, borderRadius: radius.md, overflow: 'hidden', backgroundColor: c.line }}>
    <Map style={{ flex: 1 }} mapStyle={mapStyle} logo={false} attributionPosition={{ bottom: 8, right: 8 }}>
      <Camera center={[from.lng, from.lat]} zoom={13} />
      {pins.map((p) => <Marker key={p.id} id={p.id} lngLat={[p.lng, p.lat]} onPress={() => { if (working) open(p.id); else router.push({ pathname: '/person/[id]', params: { id: p.id } }); }}><View style={{ backgroundColor: c.main, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 6, borderWidth: 2, borderColor: c.surface }}><Text style={{ fontFamily: font.bold, color: c.onMain }}>{p.label}</Text></View></Marker>)}
    </Map>
  </View>;
  return (
    <SafeAreaView style={{ flex: 1 }} edges={['top']}>
      <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={{ gap: space.md, padding: space.md, paddingBottom: space.xl }} refreshControl={<RefreshControl refreshing={false} onRefresh={reload} />}>
        <Switcher value={working ? 'offer' : 'need'} options={[['need', t('needHelp')], ['offer', t('offerHelp')]]} onChange={(k) => { if (k === 'need') setWorking(false); else if (w) setWorking(true); else router.push('/worker'); }} />
        {sandbox ? <Notice tone="info">{t('sandbox')}</Notice> : null}
        {working ? <>
          {active.map((j) => <JobCard key={j.id} job={j} onPress={() => open(j.id)} />)}
          {/* Status only: plans are not sold or linked from the app. See docs/technical/payments.md */}
          {me?.needsPlan ? <Notice tone="info">{t('planNeededApp')}</Notice> : null}
          {w ? <IdNotice services={toCheck(w)} idSeen={w.idVerified} /> : null}
          <T v="h2">{t('jobsNear')}</T>
          {w?.isAvailable ? <JobFilters w={w} value={filters} onChange={setFilters} /> : null}
          {w && !w.isAvailable ? <><T>{t('unavailable')}</T><Button title={t('editWorker')} tone="line" onPress={() => router.push('/worker')} /></> : null}
          {w?.isAvailable && !feed.data ? <Waiting error={feed.error} retry={feed.reload} /> : <ErrorNote code={feed.error} />}
          {top ? <Card key={top.id} style={{ gap: space.md }}>
            <View style={{ gap: space.xs }}>{top.askedForMe ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Icon name="starFill" size="sm" color={c.accent} /><T v="strong">{t('askedYou')}</T></View> : null}<T v="small">{getCategory(top.category).label[locale]}. {top.area}{top.distanceKm === null ? '' : `, ${t('kmAway', { km: top.distanceKm })}`}</T><T v="title">{top.title}</T><T v="strong">{top.startsAt ? t('startsOn', { when: moment(top.startsAt) }) : t(URGENCY[top.urgency])}</T><T v="price" style={{ fontSize: 34, lineHeight: 40 }}>{formatRwf(top.suggestedPrice)}</T>{top.description && top.description !== top.title ? <T>{top.description}</T> : null}</View>
            <JobVoice key={top.id} job={top} />
            <PhotoStrip jobId={top.id} photos={top.photos} />
            {me?.needsPlan ? <Button title={t('skip')} tone="line" onPress={() => setSkipped([...skipped, top.id])} /> : <OfferBox job={top} onSent={() => void feed.reload()} onSkip={() => setSkipped([...skipped, top.id])} />}
            <SaveJob key={`${top.id}${top.saved}`} job={top} onChange={() => void feed.reload()} />
          </Card> : !feed.data ? null : Object.values(filters).some((x) => x !== undefined) ? <><T live>{t('noJobsFilter')}</T><Button title={t('clearFilters')} tone="line" onPress={() => setFilters({})} /></> : <Empty title={t('noJobs')}>{t('noJobsHint')}</Empty>}
          {fresh.length > 1 ? <><T v="h2">{t('moreJobs')}</T>{fresh.slice(1).map((j) => <JobCard key={j.id} job={j} onPress={() => open(j.id)} />)}</> : null}
          {map}
          {waiting.length ? <><T v="h2">{t('yourOffer')}</T>{waiting.map((j) => <JobCard key={j.id} job={j} onPress={() => open(j.id)} />)}</> : null}
        </> : <>
          {active.map((j) => <JobCard key={j.id} job={j} onPress={() => open(j.id)} />)}
          {mine.data || !mine.error ? <ErrorNote code={mine.error} /> : <Waiting error={mine.error} retry={mine.reload} />}
          <Heading>{t('describe')}</Heading>
          <Button title={t('getHelpNow')} tone="main" onPress={() => router.push('/new')} />
          <Button title={t('findTitle')} icon="search" tone="line" onPress={() => router.push('/find')} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>{TILES.map((x) => <ServiceTile key={x.id} label={x.label[locale]} icon={x.id} onPress={() => router.push({ pathname: '/new', params: { kind: x.id } })} />)}</View>
          {workers.data?.length ? <T v="h2">{t('peopleNear', { n: workers.data.length })}</T> : null}{map}
          {saved.data?.length ? <><T v="h2">{t('savedWorkers')}</T>{saved.data.map((p) => <Card key={p.id}><Person p={p} onPress={() => router.push({ pathname: '/person/[id]', params: { id: p.id } })} /><Button title={t('askAgain', { name: p.name })} tone="line" onPress={() => router.push({ pathname: '/new', params: { ask: p.id } })} /></Card>)}</> : null}
        </>}
      </ScrollView>
    </SafeAreaView>
  );
}
