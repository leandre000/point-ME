import { space, ticketName, type JobView, type MessageKey, type SupportView } from '@pointme/shared';
import { complaintRequest, WISHES } from '@pointme/shared/help';
import * as Crypto from 'expo-crypto';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { api } from '@/lib/api';
import { useAction } from '@/lib/hooks';
import { useSession } from '@/lib/session';
import { Button, ErrorNote, Field, T } from './ui';

/** A problem, written down one question at a time. Nothing is sent before the person says so. */
export function Complaint({ about }: { about: string }) {
  const { me, t, locale } = useSession();
  const router = useRouter();
  const { busy, error, run } = useAction();
  const forJob = !['payFail', 'suspended'].includes(about);
  const [jobs, setJobs] = useState<JobView[] | null>(null);
  /** undefined: not answered yet. null: not about one of the jobs. */
  const [job, setJob] = useState<JobView | null | undefined>(forJob ? undefined : null);
  const [what, setWhat] = useState('');
  const [told, setTold] = useState(false);
  const [want, setWant] = useState<MessageKey | null>(null);
  const [sent, setSent] = useState<SupportView | null>(null);
  const [requestKey] = useState(() => Crypto.randomUUID());
  // Without the list, for example offline, the question about the job is left out.
  useEffect(() => { if (forJob) void api<JobView[]>('GET', '/jobs/mine').then((all) => { setJobs(all.slice(0, 5)); if (!all.length) setJob(null); }, () => { setJobs([]); setJob(null); }); }, [forJob]);
  if (sent) return <><T v="strong" live>{t('contactSent', { n: ticketName(sent.number) })}</T><T>{t('contactNextIn')}</T><Button title={t('cpView')} tone="main" onPress={() => router.replace({ pathname: '/request/[number]', params: { number: String(sent.number) } })} /></>;
  const send = () => run(async () => setSent(await api<SupportView>('POST', '/support', { ...complaintRequest(locale, { about, jobId: job?.id ?? null, what, want: want! }), email: me?.loginEmail ?? me?.email ?? '', locale, requestKey })));
  const pick = (title: string, on: boolean, go: () => void) => <Button key={title} title={title} tone={on ? 'dark' : 'line'} onPress={go} />;
  return (
    <View style={{ gap: space.md }}>
      {forJob ? <View style={{ gap: space.sm }}><T v="strong">{t('cpWhich')}</T>{!jobs ? <T v="small" live>{t('loading')}</T> : jobs.length ? <>{jobs.map((j) => <View key={j.id}>{pick(j.title, job?.id === j.id, () => setJob(j))}</View>)}{pick(t('cpOther'), job === null, () => setJob(null))}</> : null}</View> : null}
      {job !== undefined ? <><Field label={t('cpWhat')} value={what} onChangeText={setWhat} multiline maxLength={1200} style={{ minHeight: 96, textAlignVertical: 'top' }} />{told ? null : <Button title={t('continue')} disabled={what.trim().length < 10} onPress={() => setTold(true)} />}</> : null}
      {told ? <View style={{ gap: space.sm }}><T v="strong">{t('cpWant')}</T>{WISHES.map((x) => pick(t(x), want === x, () => setWant(x)))}</View> : null}
      {told && want ? <><T live>{t('cpCheck')}</T><ErrorNote code={error} /><Button title={t('cpSend')} icon="send" tone="main" busy={busy} disabled={what.trim().length < 10} onPress={() => void send()} /></> : null}
    </View>
  );
}
