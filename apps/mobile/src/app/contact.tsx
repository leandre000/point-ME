import { SUPPORT_EMAIL, SUPPORT_TOPICS, space, ticketName, TOPIC_LABEL, type JobView, type SupportTopic, type SupportView } from '@pointme/shared';
import * as Crypto from 'expo-crypto';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Linking, View } from 'react-native';
import { Button, Card, Chip, ErrorNote, Field, Form, Notice, Pim, T } from '@/components/ui';
import { api } from '@/lib/api';
import { useAction, useApi } from '@/lib/hooks';
import { useSession } from '@/lib/session';

/** Works signed in or not. Danger comes first. */
export default function Contact() {
  const router = useRouter();
  const { me, t, locale } = useSession();
  const { job } = useLocalSearchParams<{ job?: string }>();
  const signedIn = Boolean(me?.name);
  const { data: jobs } = useApi<JobView[]>(signedIn ? '/jobs/mine' : null);
  const { busy, error, run } = useAction();
  const [topic, setTopic] = useState<SupportTopic | null>(job ? 'job' : null);
  const [message, setMessage] = useState('');
  const [email, setEmail] = useState(me?.loginEmail ?? me?.email ?? '');
  const [jobId, setJobId] = useState<string | null>(job ?? null);
  const [requestKey] = useState(() => Crypto.randomUUID());
  const [sent, setSent] = useState<SupportView | null>(null);
  const pad = { padding: space.lg, gap: space.lg, paddingBottom: 60 };
  if (sent) return (
    <Form contentContainerStyle={pad}><Pim mood="happy" /><T v="title" live>{t('contactSent', { n: ticketName(sent.number) })}</T><T>{t('contactNext', { email: email.trim() })}</T>
      {signedIn ? <><T>{t('contactNextIn')}</T><Button title={t('cpView')} tone="main" onPress={() => router.replace({ pathname: '/request/[number]', params: { number: String(sent.number) } })} /></> : <Button title={t('goBack')} tone="main" onPress={() => router.back()} />}
    </Form>
  );
  const send = () => run(async () => setSent(await api<SupportView>('POST', '/support', { topic, message, email: email.trim(), locale, requestKey, ...(topic === 'job' && jobId ? { jobId } : {}) })));
  return (
    <Form contentContainerStyle={pad}><View style={{ gap: space.sm }}><T v="title">{t('contactSupport')}</T><T>{t('contactLead')}</T></View>
      <Card style={{ gap: space.md }}><Notice>{t('helpDanger')}</Notice><Button title={t('call112')} icon="phone" tone="danger" onPress={() => void Linking.openURL('tel:112')} /></Card>
      <View style={{ gap: space.sm }}><T v="strong">{t('contactTopic')}</T><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>{SUPPORT_TOPICS.map((x) => <Chip key={x} label={t(TOPIC_LABEL[x])} on={topic === x} onPress={() => setTopic(x)} />)}</View></View>
      {topic === 'job' && jobs?.length ? <View style={{ gap: space.sm }}><T v="strong">{t('contactJob')}</T><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}><Chip label={t('contactNoJob')} on={!jobId} onPress={() => setJobId(null)} />{jobs.slice(0, 8).map((j) => <Chip key={j.id} label={j.title} on={jobId === j.id} onPress={() => setJobId(j.id)} />)}</View></View> : null}
      <View style={{ gap: space.sm }}><Field label={t('contactMessage')} value={message} onChangeText={setMessage} multiline maxLength={2000} style={{ minHeight: 130, textAlignVertical: 'top' }} /><T v="small">{t('contactMessageHint')}</T></View>
      <Field label={t('contactEmail')} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" maxLength={254} />
      <ErrorNote code={error} />{error ? <Button title={t('writeToUs')} tone="line" onPress={() => void Linking.openURL(`mailto:${SUPPORT_EMAIL}`)} /> : null}
      <Button title={t('send')} icon="send" tone="main" busy={busy} disabled={!topic || message.trim().length < 10 || !email.includes('@')} onPress={() => void send()} />
    </Form>
  );
}
