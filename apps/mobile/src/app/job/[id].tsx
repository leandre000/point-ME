import { colors, formatRwf, radius, space, type JobView, type MessageView } from '@pointme/shared';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Linking, Platform, ScrollView, View } from 'react-native';
import { Button, Card, Chip, Field, Notice, Person, T } from '@/components/ui';
import { api } from '@/lib/api';
import { useAction, useApi, useLive } from '@/lib/hooks';
import { useSession } from '@/lib/session';

const ask = (title: string, action: string, go: () => void) => Alert.alert(title, undefined, [{ text: 'Go back', style: 'cancel' }, { text: action, onPress: go }]);
export default function Job() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { me, t, reload: reloadMe } = useSession();
  const { data: job, setData, error: loadError, reload } = useApi<JobView>(`/jobs/${id}`);
  const chatOpen = Boolean(job && job.role !== 'viewer' && (job.status === 'matched' || job.status === 'disputed'));
  const chat = useApi<MessageView[]>(chatOpen ? `/jobs/${id}/messages` : null);
  useLive(() => { void reload(); void chat.reload(); }, id);
  const { busy, error, run } = useAction();
  const [price, setPrice] = useState('');
  const [eta, setEta] = useState('30');
  const [note, setNote] = useState('');
  const [body, setBody] = useState('');
  const [stars, setStars] = useState(0);
  const [report, setReport] = useState<string | null>(null);
  if (!job) return <View style={{ padding: space.lg }}>{loadError ? <Notice>{loadError}</Notice> : <T>Loading</T>}</View>;
  const act = (path: string, b: object = {}) => run(async () => { setData(await api<JobView>('POST', `/jobs/${id}${path}`, b)); void reloadMe(); });
  const done = job.role === 'client' ? job.clientDone : job.workerDone;
  const myOffer = job.role === 'viewer' ? job.offers[0] : undefined;
  const maps = Platform.OS === 'ios' ? `maps:?daddr=${job.lat},${job.lng}` : `google.navigation:q=${job.lat},${job.lng}`;
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}><ScrollView contentContainerStyle={{ padding: space.md, gap: space.md, paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
      <T v="small">{job.area}</T><T v="title">{job.title}</T>{job.description ? <T>{job.description}</T> : null}<T v="price">{formatRwf(job.agreedPrice ?? job.suggestedPrice)}</T>
      {error && <Notice>{error.message}</Notice>}
      {job.status === 'open' && job.role === 'client' && <><T v="h2">{job.offers.length ? t('offers') : 'Looking for people nearby'}</T>
        {job.offers.map((o) => <Card key={o.id}><Person p={o.worker} /><T v="price">{formatRwf(o.price)}</T><T v="small">Here in {o.etaMinutes} min</T>{o.message ? <T>{o.message}</T> : null}<Button title={t('accept')} tone="main" busy={busy} onPress={() => ask(`Accept ${o.worker.name} for ${formatRwf(o.price)}?`, 'Accept', () => void act(`/offers/${o.id}/accept`))} /></Card>)}
        <Button title="Cancel job" tone="line" onPress={() => ask('Cancel this job?', 'Cancel job', () => void act('/cancel'))} /></>}
      {job.status === 'open' && job.role === 'viewer' && <Card><T v="h2">{myOffer ? 'Your offer is with the client' : 'Send your offer'}</T>{myOffer ? <T v="price">{formatRwf(myOffer.price)}</T> : null}
        {me?.needsPlan ? <Notice tone="info">{t('planNeeded')}</Notice> : <><Field label={t('price')} value={price} onChangeText={(v) => setPrice(v.replace(/\D/g, ''))} keyboardType="number-pad" placeholder={String(job.suggestedPrice)} /><View style={{ flexDirection: 'row', gap: space.sm }}>{['15', '30', '60', '120'].map((m) => <Chip key={m} label={`${m} min`} on={eta === m} onPress={() => setEta(m)} />)}</View><Field label="Message (optional)" value={note} onChangeText={setNote} maxLength={300} /><Button title={myOffer ? 'Update offer' : t('send')} tone="main" busy={busy} onPress={() => void act('/offers', { price: Number(price || job.suggestedPrice), etaMinutes: Number(eta), message: note })} /></>}</Card>}
      {chatOpen && <>{job.role === 'client' && job.worker ? <Card><Person p={job.worker} /></Card> : <Card><Person p={job.client} /></Card>}
        <View style={{ flexDirection: 'row', gap: space.sm }}>{job.contactPhone ? <Button style={{ flex: 1 }} title="Call" tone="line" onPress={() => void Linking.openURL(`tel:${job.contactPhone}`)} /> : null}{job.role === 'worker' ? <Button style={{ flex: 1 }} title="Directions" tone="line" onPress={() => void Linking.openURL(maps)} /> : null}</View>
        {job.status === 'matched' && (done ? <Notice tone="info">You confirmed. Waiting for the other person.</Notice> : <Button title={t('done')} tone="main" busy={busy} onPress={() => ask('Is the work finished and paid?', 'Yes', () => void act('/done'))} />)}
        {job.status === 'disputed' && <Notice tone="info">Our team is looking into this and will contact you both.</Notice>}
        <Card><T v="h2">{t('chat')}</T>{chat.data?.map((m) => { const mine = m.senderId === me?.id; return <View key={m.id} style={{ alignSelf: mine ? 'flex-end' : 'flex-start', maxWidth: '82%', backgroundColor: mine ? colors.pine : colors.mist, borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 8 }}><T style={{ color: mine ? colors.white : colors.ink }}>{m.body}</T></View>; })}
          <Field label="Message" value={body} onChangeText={setBody} maxLength={1000} /><Button title={t('send')} busy={busy} disabled={!body.trim()} onPress={() => void run(async () => { await api('POST', `/jobs/${id}/messages`, { body }); setBody(''); await chat.reload(); })} /></Card></>}
      {job.status === 'completed' && job.role !== 'viewer' && (job.reviewedByMe ? <Notice tone="info">Finished and reviewed. Thank you.</Notice> : <Card><T v="h2">How did it go?</T><View style={{ flexDirection: 'row', gap: space.sm }}>{[1, 2, 3, 4, 5].map((n) => <Chip key={n} label={String(n)} on={n <= stars} onPress={() => setStars(n)} />)}</View><Field label="Comment (optional)" value={note} onChangeText={setNote} maxLength={500} /><Button title="Send review" busy={busy} disabled={!stars} onPress={() => void act('/reviews', { stars, comment: note })} /></Card>)}
      {job.worker && job.role !== 'viewer' && job.status !== 'disputed' && (report === null ? <Button title={t('safety')} tone="danger" onPress={() => setReport('')} /> : <Card><Notice>In immediate danger, call the police on 112 first.</Notice><Button title="Call 112" tone="danger" onPress={() => void Linking.openURL('tel:112')} /><Field label="What happened?" value={report} onChangeText={setReport} multiline maxLength={1000} /><Button title="Send report" busy={busy} disabled={!report.trim()} onPress={() => void run(async () => { await api('POST', '/reports', { jobId: id, reason: 'safety', details: report }); setReport(null); await reload(); })} /></Card>)}
    </ScrollView></KeyboardAvoidingView>
  );
}
