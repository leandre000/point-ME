import { CATEGORIES, formatRwf, MAX_PHOTOS, radius, space, type JobDraft, type JobView } from '@pointme/shared';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Alert, Image, KeyboardAvoidingView, Linking, Platform, ScrollView, View } from 'react-native';
import { PlacePicker, type Spot } from '@/components/place';
import { Button, Chip, ErrorNote, Field, Notice, PriceStepper, T } from '@/components/ui';
import { api } from '@/lib/api';
import { enablePush } from '@/lib/device';
import { useAction } from '@/lib/hooks';
import { newKey } from '@/lib/key';
import { pickPhoto, type Photo } from '@/lib/photo';
import { useSession } from '@/lib/session';

export default function NewJob() {
  const router = useRouter();
  const { t, locale } = useSession();
  const { busy, error, run } = useAction();
  const [text, setText] = useState('');
  const [draft, setDraft] = useState<JobDraft | null>(null);
  const [price, setPrice] = useState(0);
  const [area, setArea] = useState('');
  const [spot, setSpot] = useState<Spot | null>(null);
  const [photos, setPhotos] = useState<Photo[]>([]);
  // The same key goes out when "Send" is pressed again after a dropped connection, so the job is made once.
  const requestKey = useRef('');
  const read = () => run(async () => { const d = await api<JobDraft>('POST', '/ai/draft-job', { text: text.trim() }); setDraft(d); setPrice(Math.round((d.priceMin + d.priceMax) / 1000) * 500); requestKey.current = newKey(); });
  if (!draft) return (
    <ScrollView contentContainerStyle={{ padding: space.lg, gap: space.lg }} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
      <T v="title">{t('describe')}</T><Field label={t('ownWords')} value={text} onChangeText={setText} multiline maxLength={500} style={{ minHeight: 140, textAlignVertical: 'top' }} placeholder={t('describeHint')} autoFocus />
      <ErrorNote code={error} /><Button title={t('continue')} tone="main" busy={busy} disabled={text.trim().length < 5} onPress={() => void read()} />
    </ScrollView>
  );
  const post = () => run(async () => {
    const j = await api<JobView>('POST', '/jobs', { category: draft.category, title: draft.title, description: text, suggestedPrice: price, urgency: draft.urgency, area, requestKey: requestKey.current, ...spot });
    let failed = false;
    for (const p of photos.slice(j.photos.length)) await api('POST', `/jobs/${j.id}/photos`, p.blob).catch(() => { failed = true; });
    if (failed) Alert.alert(t('photos'), t('photoFailed'));
    void enablePush().catch(() => undefined);
    router.replace({ pathname: '/job/[id]', params: { id: j.id } });
  });
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}><ScrollView contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: 60 }} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
      <View style={{ gap: space.sm }}><T v="title">{t('understood')}</T><T>{t('canChange')}</T></View>
      {draft.safetyNote ? <View style={{ gap: space.sm }}><Notice>{t('safetyWarning')}</Notice><Button title={t('call112')} tone="danger" onPress={() => void Linking.openURL('tel:112')} /></View> : null}
      <Field label={t('title')} value={draft.title} onChangeText={(title) => setDraft({ ...draft, title })} maxLength={80} />
      <Field label={t('ownWords')} value={text} onChangeText={setText} multiline maxLength={1000} style={{ minHeight: 90, textAlignVertical: 'top' }} />
      <View style={{ gap: space.sm }}><T v="strong">{t('kindOfWork')}</T><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>{CATEGORIES.map((c) => <Chip key={c.id} label={c.label[locale]} on={draft.category === c.id} onPress={() => setDraft({ ...draft, category: c.id })} />)}</View></View>
      <View style={{ gap: space.sm }}><T v="strong">{t('when')}</T><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>{(['now', 'today', 'flexible'] as const).map((u) => <Chip key={u} label={t(u)} on={draft.urgency === u} onPress={() => setDraft({ ...draft, urgency: u })} />)}</View></View>
      <View style={{ gap: space.sm }}><T v="strong">{t('wouldPay')}</T><PriceStepper label={t('wouldPay')} value={price} onChange={setPrice} /><T v="small">{t('guide', { min: formatRwf(draft.priceMin), max: formatRwf(draft.priceMax) })}. {t('guideHint')}</T></View>
      <Field label={t('area')} value={area} onChangeText={setArea} placeholder="Kimironko" maxLength={80} />
      <PlacePicker label={t('exactPlace')} hint={t('placeHint')} value={spot} onChange={setSpot} />
      <View style={{ gap: 12 }}><T v="strong">{t('photos')} ({t('optional')})</T>
        {photos.length ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>{photos.map((p, i) => <View key={p.uri} style={{ gap: space.xs }}><Image source={{ uri: p.uri }} accessibilityLabel={`${t('photos')} ${i + 1}`} style={{ width: 140, height: 105, borderRadius: radius.md }} /><Button title={t('remove')} tone="line" onPress={() => setPhotos(photos.filter((x) => x !== p))} /></View>)}</View> : null}
        {photos.length < MAX_PHOTOS ? <Button title={t('addPhoto')} tone="line" busy={busy} onPress={() => void run(async () => { const p = await pickPhoto(); if (p) setPhotos((all) => [...all, p]); })} /> : null}<T v="small">{t('photoHint')}</T></View>
      <ErrorNote code={error} />{spot ? null : <T v="small">{t('setPlace')}</T>}
      <Button title={t('post')} tone="main" busy={busy} disabled={!spot || area.trim().length < 2 || draft.title.trim().length < 5 || price < 1000} onPress={() => void post()} />
    </ScrollView></KeyboardAvoidingView>
  );
}
