import { REQUEST_LABEL, space, ticketName, TOPIC_LABEL, type SupportView } from '@pointme/shared';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Button, Card, Empty, ErrorNote, Field, Form, T, Waiting } from '@/components/ui';
import { api } from '@/lib/api';
import { useAction, useApi } from '@/lib/hooks';
import { useColors } from '@/lib/look';
import { useSession } from '@/lib/session';

function Request({ x, onChange }: { x: SupportView; onChange: () => Promise<void> }) {
  const c = useColors();
  const { t, date } = useSession();
  const { busy, error, run } = useAction();
  const [body, setBody] = useState('');
  const [open, setOpen] = useState(false);
  const send = () => run(async () => { await api('POST', `/support/${x.id}/messages`, { body }); setBody(''); setOpen(false); await onChange(); });
  return (
    <Card style={{ gap: space.md }}><View><T v="h2">{`${ticketName(x.number)}. ${t(TOPIC_LABEL[x.topic])}`}</T><T v="strong">{t(REQUEST_LABEL[x.status])}</T></View>
      {x.messages.map((m) => <View key={m.id} style={{ borderRadius: 18, padding: space.md, backgroundColor: m.from === 'staff' ? c.tint : c.background }}><T v="small">{`${m.from === 'staff' ? 'PointMe' : t('you')}, ${date(m.createdAt)}`}</T><T>{m.body}</T></View>)}
      {open ? <><Field label={t('contactMessage')} value={body} onChangeText={setBody} multiline maxLength={2000} /><ErrorNote code={error} /><Button title={t('send')} busy={busy} disabled={!body.trim()} onPress={() => void send()} /></> : <Button title={t('writeAgain')} tone="line" onPress={() => setOpen(true)} />}
    </Card>
  );
}

export default function Requests() {
  const router = useRouter();
  const { t } = useSession();
  const { data, error, reload } = useApi<SupportView[]>('/support/mine');
  return (
    <Form contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: 60 }}><T v="title">{t('myRequests')}</T>
      {data ? <ErrorNote code={error} /> : <Waiting error={error} retry={reload} />}
      {data?.length === 0 ? <Empty title={t('myRequests')}>{t('noRequests')}</Empty> : null}
      {data?.map((x) => <Request key={x.id} x={x} onChange={reload} />)}
      {data ? <Button title={t('contactSupport')} tone="main" onPress={() => router.push('/contact')} /> : null}
    </Form>
  );
}
