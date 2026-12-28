import { formatRwf, fromKigali, getCategory, isCategory, MAX_PHOTOS, nearestArea, radius, space, toKigali, type CategoryId, type JobDraft, type JobView, type ProfileView, type WorkerNearView } from '@pointme/shared';
import * as Haptics from 'expo-haptics';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert, Image, Linking, View } from 'react-native';
import { PlacePicker, type Spot } from '@/components/place';
import { ServiceField, ServicePicker } from '@/components/service-picker';
import { NeedsContact } from '@/components/sign-in';
import { Button, Card, Chip, ErrorNote, Form, Field, Notice, PriceStepper, T } from '@/components/ui';
import { sendVoice, VoicePlayer, VoiceRecorder, type Voice } from '@/components/voice';
import { api } from '@/lib/api';
import { enablePush } from '@/lib/device';
import { useAction, useApi, useKeyboard } from '@/lib/hooks';
import { newKey } from '@/lib/key';
import { pickPhoto, type Photo } from '@/lib/photo';
import { useSession } from '@/lib/session';

const HOURS = ['08', '10', '12', '14', '16', '18'];
/** The next six days, as Kigali dates. */
const days = () => [1, 2, 3, 4, 5, 6].map((n) => toKigali(new Date(Date.now() + n * 86_400_000)).slice(0, 10));

export default function Page() { return <NeedsContact><NewJob /></NeedsContact>; }

function NewJob() {
  const router = useRouter();
  const { ask, again, kind } = useLocalSearchParams<{ ask?: string; again?: string; kind?: string }>();
  const before = useApi<JobView>(again ? `/jobs/${again}` : null).data;
  const known = kind ?? before?.category;
  // Named in the help assistant. The person still says what they need in their own words.
  const named = known && isCategory(known) ? getCategory(known) : undefined;
  const { t, locale, date } = useSession();
  const asked = useApi<ProfileView>(ask ? `/people/${ask}` : null).data;
  const [day, setDay] = useState('');
  const [hour, setHour] = useState('10');
  const { busy, error, run } = useAction();
  const [text, setText] = useState('');
  const [voice, setVoice] = useState<Voice | null>(null);
  /** Chosen by the person when they speak instead of writing, because we do not listen to the recording. */
  const [spoken, setSpoken] = useState<CategoryId | null>(null);
  const words = text.trim();
  const typing = useKeyboard();
  const onlyVoice = Boolean(voice) && !words;
  const voiceTitle = (c: CategoryId) => `${getCategory(c).label[locale]}: ${t('voiceNote').toLowerCase()}`;
  const [draft, setDraft] = useState<JobDraft | null>(null);
  const [price, setPrice] = useState(0);
  const [area, setArea] = useState('');
  const [spot, setSpot] = useState<Spot | null>(null);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [waiting, setWaiting] = useState(false);
  const near = useApi<WorkerNearView[]>(draft && spot ? `/workers/nearby?lat=${spot.lat}&lng=${spot.lng}&radiusKm=5&category=${draft.category}` : null).data;
  const filled = useRef(false);
  useEffect(() => {
    if (filled.current || before?.role !== 'client') return;
    filled.current = true;
    setText((before.description || before.title).slice(0, 500)); setArea(before.area); setSpot({ lat: before.lat, lng: before.lng }); setSpoken(before.category);
  }, [before]);
  // The same key goes out when "Send" is pressed again after a dropped connection, so the job is made once.
  const requestKey = useRef('');
  const read = () => run(async () => { const d = await api<JobDraft>('POST', '/ai/draft-job', onlyVoice ? { category: spoken } : { text: words, ...(named ? { category: named.id } : {}) }); setDraft(onlyVoice ? { ...d, title: voiceTitle(d.category) } : d); setPrice(filled.current && before ? before.suggestedPrice : Math.round((d.priceMin + d.priceMax) / 1000) * 500); requestKey.current = newKey(); });
  if (!draft) return (
    <Form key="ask" contentContainerStyle={{ padding: space.lg, gap: space.lg }}>
      <T v="title">{t('describe')}</T>{asked ? <Notice tone="info">{t('askingFor', { name: asked.name })}</Notice> : null}{named ? <Notice tone="info">{named.label[locale]}</Notice> : null}<Field label={t('ownWords')} value={text} onChangeText={setText} multiline maxLength={500} style={{ minHeight: 140, textAlignVertical: 'top' }} placeholder={t('describeHint')} autoFocus />
      {/* While someone types, this would push Continue under the keyboard. It returns when the keyboard closes. */}
      {typing && words && !voice ? null : <View style={{ gap: space.sm }}><T v="strong">{t('orSayIt')}</T><VoiceRecorder value={voice} onChange={setVoice} /></View>}
      {onlyVoice ? <View style={{ gap: space.sm }}><T v="strong">{t('chooseKind')}</T><ServicePicker chosen={spoken ? [spoken] : []} onPick={setSpoken} /></View> : null}
      <ErrorNote code={error} /><Button title={t('continue')} tone="main" busy={busy} disabled={onlyVoice ? !spoken : words.length < 5} onPress={() => void read()} />
    </Form>
  );
  const post = () => run(async () => {
    const j = await api<JobView>('POST', '/jobs', { category: draft.category, title: draft.title, description: text, suggestedPrice: price, urgency: day ? 'flexible' : draft.urgency, ...(day ? { startsAt: fromKigali(`${day}T${hour}:00`) } : {}), ...(asked ? { askedWorkerId: asked.id } : {}), area, requestKey: requestKey.current, ...spot });
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    let failed = false;
    for (const p of photos.slice(j.photos.length)) await api('POST', `/jobs/${j.id}/photos`, p.blob).catch(() => { failed = true; });
    if (failed) Alert.alert(t('photos'), t('photoFailed'));
    if (voice && !j.voice) await sendVoice(j.id, voice).catch(() => Alert.alert(t('voiceNote'), t('voiceFailed')));
    void enablePush().catch(() => undefined);
    router.replace({ pathname: '/job/[id]', params: { id: j.id } });
  });
  // A grey button that does not say why leaves people stuck.
  const missing = draft.title.trim().length < 5 ? 'needTitle' : price < 1000 ? 'needPrice' : area.trim().length < 2 ? 'needArea' : spot ? null : 'setPlace';
  // Its own key, so this step opens at the top and not where the last one was scrolled to.
  return (
    <Form key="check" contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: 60 }}>
      <View style={{ gap: space.sm }}><T v="title">{t(onlyVoice ? 'checkRequest' : 'understood')}</T><T>{t('canChange')}</T></View>
      {asked ? <Notice tone="info">{t('askingFor', { name: asked.name })}</Notice> : null}
      {draft.safetyNote ? <View style={{ gap: space.sm }}><Notice>{t('safetyWarning')}</Notice><Button title={t('call112')} tone="danger" onPress={() => void Linking.openURL('tel:112')} /></View> : null}
      <Field label={t('title')} value={draft.title} onChangeText={(title) => setDraft({ ...draft, title })} maxLength={80} />
      <Field label={t('ownWords')} value={text} onChangeText={setText} multiline maxLength={1000} style={{ minHeight: 90, textAlignVertical: 'top' }} />
      {voice ? <VoicePlayer seconds={voice.seconds} load={() => Promise.resolve(voice.uri)} /> : null}
      {draft.restricted ? <Notice>{t('notYet')}</Notice> : null}
      <ServiceField value={draft.category} onChange={(id) => { setWaiting(false); setDraft({ ...draft, category: id, title: draft.title === voiceTitle(draft.category) ? voiceTitle(id) : draft.title }); }} />
      <View style={{ gap: space.sm }}><T v="strong">{t('when')}</T><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>{(['now', 'today', 'flexible'] as const).map((u) => <Chip key={u} label={t(u)} on={!day && draft.urgency === u} onPress={() => { setDay(''); setDraft({ ...draft, urgency: u }); }} />)}<Chip label={t('chooseDay')} icon="calendar" on={Boolean(day)} onPress={() => setDay(days()[0]!)} /></View>
        {day ? <><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>{days().map((d, i) => <Chip key={d} label={i ? date(fromKigali(`${d}T12:00`)) : t('tomorrow')} on={day === d} onPress={() => setDay(d)} />)}</View><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>{HOURS.map((h) => <Chip key={h} label={`${h}:00`} on={hour === h} onPress={() => setHour(h)} />)}</View></> : null}</View>
      <View style={{ gap: space.sm }}><T v="strong">{t('wouldPay')}</T><PriceStepper label={t('wouldPay')} value={price} onChange={setPrice} /><T v="small">{draft.priceSource === 'finished_jobs' ? `${t('guideReal', { min: formatRwf(draft.priceMin), max: formatRwf(draft.priceMax) })}.` : t('noGuide')} {t('guideHint')}</T></View>
      <Field label={t('area')} value={area} onChangeText={setArea} placeholder={t('areaHint')} maxLength={80} />
      <PlacePicker label={t('exactPlace')} hint={t('placeHint')} value={spot} onChange={(s) => { setSpot(s); setArea((a) => a.trim() ? a : nearestArea(s) ?? a); }} />
      {near ? near.length ? <T v="strong">{t('peopleNear', { n: near.length })}</T> : <Card style={{ gap: space.sm }}><T live>{t(waiting ? 'willTell' : 'noPeopleNear')}</T>{waiting ? null : <Button title={t('tellMe')} icon="bell" tone="line" busy={busy} onPress={() => void run(async () => { await api('POST', '/me/waits', { category: draft.category, ...spot, radiusKm: 5 }); setWaiting(true); })} />}</Card> : null}
      <View style={{ gap: 12 }}><T v="strong">{t('photos')} ({t('optional')})</T>
        {photos.length ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>{photos.map((p, i) => <View key={p.uri} style={{ gap: space.xs }}><Image source={{ uri: p.uri }} accessibilityLabel={`${t('photos')} ${i + 1}`} style={{ width: 140, height: 105, borderRadius: radius.md }} /><Button title={t('remove')} tone="line" onPress={() => setPhotos(photos.filter((x) => x !== p))} /></View>)}</View> : null}
        {photos.length < MAX_PHOTOS ? <Button title={t('addPhoto')} icon="camera" tone="line" busy={busy} onPress={() => void run(async () => { const p = await pickPhoto(); if (p) setPhotos((all) => [...all, p]); })} /> : null}<T v="small">{t('photoHint')}</T></View>
      <ErrorNote code={error} />{missing ? <T v="small" live>{t(missing)}</T> : null}
      <Button title={t('post')} tone="main" busy={busy} disabled={Boolean(missing)} onPress={() => void post()} />
    </Form>
  );
}
