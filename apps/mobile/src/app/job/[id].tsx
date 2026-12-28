import { directionLinks, formatRwf, MAX_PHOTOS, priceParts, radius, REPORT_REASONS, space, type JobView, type MessageKey, type MessageView, type ReportReason } from '@pointme/shared';
import * as Haptics from 'expo-haptics';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Alert, Keyboard, Linking, Platform, RefreshControl, Share, View, type ScrollViewInstance } from 'react-native';
import { Icon } from '@/components/icon';
import { SaveJob } from '@/components/save-job';
import { OfferBox } from '@/components/offer-box';
import { Arrive, Button, Card, Cheer, Chip, ErrorNote, Form, Field, Notice, Person, PhotoStrip, Pim, Progress, STATUS, T, Waiting } from '@/components/ui';
import { JobVoice, sendVoice, VoiceRecorder, type Voice } from '@/components/voice';
import { api } from '@/lib/api';
import { useAction, useApi, useLive } from '@/lib/hooks';
import { pickPhoto } from '@/lib/photo';
import { useColors } from '@/lib/look';
import { usePimAway } from '@/lib/pim';
import { useSession } from '@/lib/session';

const REASON: Record<ReportReason, MessageKey> = { safety: 'reasonSafety', identity: 'reasonIdentity', no_show: 'reasonNoShow', price: 'reasonPrice', other: 'reasonOther' };

function Safety({ jobId, onSent }: { jobId: string; onSent: () => Promise<void> }) {
  const router = useRouter();
  const { t } = useSession();
  const { busy, error, run } = useAction();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<ReportReason>('safety');
  const [details, setDetails] = useState('');
  if (!open) return <Button title={t('safety')} icon="shield" tone="danger" onPress={() => setOpen(true)} />;
  return (
    <Card style={{ gap: space.md }}><T v="title">{t('youFirst')}</T><T>{t('inDanger')}</T><Button title={t('call112')} tone="danger" onPress={() => void Linking.openURL('tel:112')} />
      <T v="strong">{t('whatHappened')}</T><View style={{ gap: space.sm, alignItems: 'flex-start' }}>{REPORT_REASONS.map((r) => <Chip key={r} label={t(REASON[r])} on={reason === r} onPress={() => setReason(r)} />)}</View>
      <Field label={`${t('comment')} (${t('optional')})`} value={details} onChangeText={setDetails} multiline maxLength={1000} /><T v="small">{t('reportEffect')}</T><ErrorNote code={error} />
      <Button title={t('sendReport')} busy={busy} onPress={() => void run(async () => { await api('POST', '/reports', { jobId, reason, details }); setOpen(false); await onSent(); })} /><Button title={t('goBack')} tone="line" onPress={() => setOpen(false)} />
      <Button title={t('contactSupport')} icon="chat" tone="line" onPress={() => router.push({ pathname: '/contact', params: { job: jobId } })} />
    </Card>
  );
}

/** The client can add a voice note later, or take back what they said. */
function VoiceEdit({ job, onChange }: { job: JobView; onChange: (j: JobView) => void }) {
  const { t } = useSession();
  const { busy, error, run } = useAction();
  const [voice, setVoice] = useState<Voice | null>(null);
  const remove = () => Alert.alert(t('confirmRemoveVoice'), undefined, [{ text: t('goBack'), style: 'cancel' }, { text: t('remove'), style: 'destructive', onPress: () => void run(async () => onChange(await api<JobView>('DELETE', `/jobs/${job.id}/voice`))) }]);
  if (job.voice) return <View style={{ gap: space.sm }}><Button title={t('removeVoice')} icon="trash" tone="line" busy={busy} onPress={remove} /><ErrorNote code={error} /></View>;
  return <View style={{ gap: space.sm }}><VoiceRecorder value={voice} onChange={setVoice} />{voice ? <Button title={t('sendVoice')} icon="send" tone="main" busy={busy} onPress={() => void run(async () => { onChange(await sendVoice(job.id, voice)); setVoice(null); })} /> : null}<ErrorNote code={error} /></View>;
}

function Review({ job, onSent }: { job: JobView; onSent: () => Promise<void> }) {
  const { t } = useSession();
  const { busy, error, run } = useAction();
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState('');
  return (
    <Card style={{ gap: space.md }}><Cheer /><T v="title" style={{ textAlign: 'center' }}>{t('fixed')}</T><T style={{ textAlign: 'center' }}>{t('keepsAll', { price: formatRwf(job.agreedPrice ?? job.suggestedPrice) })}</T>
      <T v="strong">{t('howWasIt')}</T><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>{[1, 2, 3, 4, 5].map((n) => <Chip key={n} label={String(n)} hint={t('starsOf', { n })} on={n <= stars} onPress={() => setStars(n)} />)}</View>
      <Field label={`${t('comment')} (${t('optional')})`} value={comment} onChangeText={setComment} multiline maxLength={500} /><ErrorNote code={error} />
      <Button title={t('sendReview')} tone="main" busy={busy} disabled={!stars} onPress={() => void run(async () => { await api('POST', `/jobs/${job.id}/reviews`, { stars, comment }); await onSent(); })} />
    </Card>
  );
}

type Part = 'offers' | 'chat' | 'done' | 'review';
/** The job is finished, taken or removed. Nothing the person did wrong, so it does not look like an error. */
function Gone() {
  const router = useRouter();
  const { me, t } = useSession();
  return <View style={{ flex: 1, justifyContent: 'center', padding: space.lg, gap: space.lg }}><Pim /><View style={{ gap: space.sm }}><T v="title" style={{ textAlign: 'center' }}>{t('jobGone')}</T><T style={{ textAlign: 'center' }}>{t('jobGoneHint')}</T></View>
    <Button title={t(me?.worker ? 'jobsNear' : 'yourJobs')} tone="main" onPress={() => router.replace(me?.worker ? '/' : '/jobs')} /></View>;
}
export default function Job() {
  const c = useColors();
  const page = useRef<ScrollViewInstance>(null);
  const at = useRef<Partial<Record<Part, number>>>({});
  const goTo = (part: Part) => { const y = at.current[part]; if (y !== undefined) page.current?.scrollTo({ y: Math.max(0, y - space.md), animated: true }); };
  /** Remembers where a part of the page is, so an alert about it can open it there. */
  const spot = (part: Part, inside: ReactNode) => <View onLayout={(e) => { at.current[part] = e.nativeEvent.layout.y; }} style={{ gap: space.md }}>{inside}</View>;
  const router = useRouter();
  const { id, part } = useLocalSearchParams<{ id: string; part?: Part }>();
  const { me, t, eta, moment, reload: reloadMe } = useSession();
  const { data: job, setData, error: loadError, reload } = useApi<JobView>(`/jobs/${id}`);
  const party = Boolean(job && job.role !== 'viewer');
  const live = job?.status === 'matched' || job?.status === 'disputed';
  const chat = useApi<MessageView[]>(party && live ? `/jobs/${id}/messages` : null);
  useLive(() => { void reload(); void chat.reload(); }, id);
  const { busy, error, run } = useAction();
  const [body, setBody] = useState('');
  const here = Boolean(job && (part !== 'chat' || chat.data || !live));
  // Photos and messages settle first, or the page would move away again.
  useEffect(() => { if (!here || !part) return; const wait = setTimeout(() => goTo(part), 500); return () => clearTimeout(wait); }, [here, part]);
  usePimAway(Boolean(job && (live || (job.status === 'open' && job.role !== 'client') || (job.status === 'completed' && !job.reviewedByMe))));
  if (!job && loadError === 'NOT_FOUND') return <Gone />;
  if (!job) return <View style={{ padding: space.lg }}><Waiting error={loadError} retry={reload} /></View>;
  const client = job.role === 'client';
  const act = (path: string) => run(async () => { setData(await api<JobView>('POST', `/jobs/${id}${path}`, {})); void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined); void reloadMe().catch(() => undefined); });
  const ask = (title: string, action: string, go: () => void) => Alert.alert(title, undefined, [{ text: t('goBack'), style: 'cancel' }, { text: action, onPress: go }]);
  // The answer is at the top. With the keyboard open it would slide out of sight, and people would press again.
  const finish = async () => { Keyboard.dismiss(); await act('/done'); page.current?.scrollTo({ y: 0, animated: true }); };
  const done = client ? job.clientDone : job.workerDone;
  const other = client ? job.worker : job.client;
  const agreed = party ? priceParts(job.offers.find((o) => o.status === 'accepted')) : null;
  const profile = (personId: string) => router.push({ pathname: '/person/[id]', params: { id: personId } });
  const maps = directionLinks(job, Platform.OS === 'ios' ? 'ios' : 'android');
  const showWay = () => Linking.openURL(maps.app).catch(() => Linking.openURL(maps.web)).catch(() => undefined);
  // Who is coming and what for, never the address or a phone number: the message leaves PointMe.
  const tell = () => { if (job.worker) void Share.share({ message: `${t('tellText', { name: job.worker.name, title: job.title, area: job.area, id: job.worker.idVerified ? `${t('idChecked')}.` : '' })}${job.startsAt ? ` ${t('startsOn', { when: moment(job.startsAt) })}` : ''}`.trim() }).catch(() => undefined); };
  // Offers or the matched person come first. The photos and the voice note stay below them.
  const acting = client && (job.offers.length > 0 || live);
  const media = <>
      <JobVoice job={job} />
      <PhotoStrip jobId={id} photos={job.photos} />
      {client && (job.status === 'open' || job.status === 'matched') ? <VoiceEdit job={job} onChange={setData} /> : null}
      {client && (job.status === 'open' || job.status === 'matched') && job.photos.length < MAX_PHOTOS ? <Button title={t('addPhoto')} icon="camera" tone="line" busy={busy} onPress={() => void run(async () => { const p = await pickPhoto(); if (p) setData(await api<JobView>('POST', `/jobs/${id}/photos`, p.blob)); })} /> : null}
  </>;
  return (
    <Form view={page} contentContainerStyle={{ padding: space.md, gap: space.md, paddingBottom: 60 }} refreshControl={<RefreshControl refreshing={false} onRefresh={() => { void reload(); void chat.reload(); }} />}>
      <ErrorNote code={loadError} />
      <View style={{ gap: space.sm }}><T v="small">{job.area}. {t(STATUS[job.status])}</T><T v="title">{job.title}</T>{job.description && job.description !== job.title ? <T>{job.description}</T> : null}{job.startsAt ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}><Icon name="calendar" color={c.accent} /><T v="strong">{t('startsOn', { when: moment(job.startsAt) })}</T></View> : null}<T v="price">{formatRwf(job.agreedPrice ?? job.suggestedPrice)}</T>{agreed ? <T v="small">{t('priceParts', agreed)}</T> : null}</View>
      {party ? <Progress job={job} /> : null}
      {acting ? null : media}
      <ErrorNote code={error} />
      {job.status === 'open' && client ? spot('offers', <>
        {job.offers.length ? <T v="title">{t('chooseWho')}</T> : <Card style={{ alignItems: 'center', paddingVertical: space.lg }}><Pim /><T v="h2" style={{ textAlign: 'center' }}>{t('asking')}</T><T v="small" style={{ textAlign: 'center' }}>{t('askingHint')}</T></Card>}
        {job.offers.map((o, i) => <Arrive key={o.id}><Card style={{ gap: 12 }}><Person p={o.worker} onPress={() => profile(o.worker.id)} /><View style={{ gap: space.xs }}><T v="price" style={{ fontSize: 30, lineHeight: 36 }}>{formatRwf(o.price)}</T>{priceParts(o) ? <T>{t('priceParts', priceParts(o)!)}</T> : null}<View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}><Icon name={job.startsAt ? 'calendar' : 'clock'} size="sm" color={c.accent} /><T v="strong" style={{ flex: 1 }}>{job.startsAt ? t('startsOn', { when: moment(job.startsAt) }) : t('hereIn', { eta: eta(o.etaMinutes) })}</T></View></View>{o.message ? <T>{o.message}</T> : null}<Button title={t('accept', { price: formatRwf(o.price) })} tone={i === 0 ? 'main' : 'dark'} busy={busy} onPress={() => ask(t('confirmAccept', { name: o.worker.name, price: formatRwf(o.price) }), t('yes'), () => void act(`/offers/${o.id}/accept`))} /></Card></Arrive>)}
      </>) : null}
      {job.status === 'open' && !client ? <Card style={{ gap: space.md }}><T v="h2">{t('yourOffer')}</T>{job.offers.length ? <Notice tone="info">{t('offerSent')}</Notice> : null}
        {!me?.worker ? <Button title={t('offerSkills')} tone="main" onPress={() => router.push('/worker')} /> : me.needsPlan && !job.offers.length ? <Notice tone="info">{t('planNeededApp')}</Notice> : <OfferBox key={job.offers[0]?.id ?? 'new'} job={job} onSent={setData} />}</Card> : null}
      {job.role === 'viewer' && job.status === 'open' && me?.worker ? <SaveJob key={String(job.saved)} job={job} onChange={() => void reload()} /> : null}
      {job.role === 'viewer' && job.status !== 'open' ? <Notice tone="info">{t(job.status === 'cancelled' ? 'cancelledNote' : job.status === 'expired' ? 'expiredNote' : 'notChosen')}</Notice> : null}
      {party && other && (live || job.status === 'completed') ? <Card style={{ gap: 12 }}><Person p={other} onPress={() => profile(other.id)} />
        <View style={{ flexDirection: 'row', gap: space.sm }}>{job.contactPhone ? <Button style={{ flex: 1 }} title={t('call')} icon="phone" onPress={() => void Linking.openURL(`tel:${job.contactPhone}`)} /> : null}{live ? <Button style={{ flex: 1 }} title={t('chat')} icon="chat" tone="line" onPress={() => goTo('chat')} /> : null}</View>{job.role === 'worker' && job.exactLocation ? <Button title={t('directions')} icon="route" tone="line" onPress={() => void showWay()} /> : null}
        {job.contactPhone && !job.contactConfirmed ? <T v="small">{job.contactPhone}, {t('notConfirmed')}. {t('notConfirmedHint')}</T> : null}
        {client && live ? <><Button title={t('tellSomeone')} icon="share" tone="line" onPress={tell} /><T v="small">{t('tellSomeoneHint')}</T></> : null}</Card> : null}
      {party && job.status === 'matched' ? spot('done', <Card style={{ gap: 12 }}><T v="h2">{t('confirmDone')}</T><T v="small">{t(done ? 'waitingOther' : 'bothConfirm')}</T>{done ? null : <Button title={t('done')} tone="main" busy={busy} onPress={() => ask(t('confirmDone'), t('yes'), () => void finish())} />}</Card>) : null}
      {party && job.status === 'disputed' ? <Notice tone="info">{t('disputedNote')}</Notice> : null}
      {party && live ? spot('chat', <Card style={{ gap: 12 }}><T v="h2">{t('chat')}</T>{chat.data ? <ErrorNote code={chat.error} /> : <Waiting error={chat.error} retry={chat.reload} />}{chat.data?.length === 0 ? <T v="small">{t('chatEmpty')}</T> : null}
        {chat.data?.map((m) => { const mine = m.senderId === me?.id; return <Arrive key={m.id} style={{ alignSelf: mine ? 'flex-end' : 'flex-start', maxWidth: '82%', backgroundColor: mine ? c.action : c.tint, borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 8 }}><T style={{ color: mine ? c.onAction : c.text }}>{m.body}</T></Arrive>; })}
        <Field label={t('writeMessage')} value={body} onChangeText={setBody} maxLength={1000} /><Button title={t('send')} icon="send" busy={busy} disabled={!body.trim()} onPress={() => void run(async () => { await api('POST', `/jobs/${id}/messages`, { body }); setBody(''); await chat.reload(); })} /></Card>) : null}
      {party && job.status === 'completed' ? (job.reviewedByMe ? <><Notice tone="info">{t('reviewed')}</Notice>{client && other ? <Button title={t('askAgain', { name: other.name })} tone="main" onPress={() => router.push({ pathname: '/new', params: { ask: other.id } })} /> : null}</> : spot('review', <Review job={job} onSent={reload} />)) : null}
      {acting ? media : null}
      {party && job.status === 'cancelled' ? <Notice tone="info">{t('cancelledNote')}</Notice> : null}
      {party && job.status === 'expired' ? <Notice tone="info">{t('expiredNote')}</Notice> : null}
      {client && (job.status === 'cancelled' || job.status === 'expired') ? <Button title={t('postAgain')} tone="main" onPress={() => router.replace({ pathname: '/new', params: { again: id } })} /> : null}
      {(client && job.status === 'open') || (party && job.status === 'matched') ? <Button title={t('cancelJob')} tone="line" busy={busy} onPress={() => ask(t('confirmCancel'), t('cancelJob'), () => void act('/cancel'))} /> : null}
      {job.worker && party && job.status !== 'disputed' ? <Safety jobId={id} onSent={reload} /> : null}
    </Form>
  );
}
