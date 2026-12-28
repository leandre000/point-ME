import { requestLabel, space, ticketName, TOPIC_LABEL, type SupportView } from '@pointme/shared';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, View } from 'react-native';
import { Button, ErrorNote, Field, Form, T, Waiting } from '@/components/ui';
import { api } from '@/lib/api';
import { useAction, useApi } from '@/lib/hooks';
import { useColors } from '@/lib/look';
import { useSession } from '@/lib/session';

/** One request, by the number the person was given. */
export default function RequestScreen() {
  const { number } = useLocalSearchParams<{ number: string }>();
  const c = useColors();
  const { t, date } = useSession();
  const { data: x, error, reload } = useApi<SupportView>(`/support/requests/${encodeURIComponent(number)}`);
  const { busy, error: failed, run } = useAction();
  const [body, setBody] = useState('');
  const [open, setOpen] = useState(false);
  const id = x?.newAnswer ? x.id : null;
  // Opened, so its answers are no longer new.
  useEffect(() => { if (id) void api('POST', `/support/${id}/seen`, {}).catch(() => undefined); }, [id]);
  const send = () => run(async () => { await api('POST', `/support/${x!.id}/messages`, { body }); setBody(''); setOpen(false); await reload(); });
  const stop = () => run(async () => { await api('POST', `/support/${x!.id}/cancel`, {}); await reload(); });
  const ask = () => Alert.alert(t('requestCancelAsk', { n: ticketName(x!.number) }), t('requestCancelNote'), [{ text: t('requestKeep'), style: 'cancel' }, { text: t('requestCancel'), style: 'destructive', onPress: () => void stop() }]);
  return (
    <Form contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: 60 }}><T v="title">{x ? ticketName(x.number) : t('myRequests')}</T>
      {x ? <ErrorNote code={error} /> : <Waiting error={error} retry={reload} />}
      {x ? <><T v="small">{`${t(TOPIC_LABEL[x.topic])}. ${date(x.createdAt)}`}</T><T v="strong" live>{t(requestLabel(x))}</T>
        {x.messages.map((m) => <View key={m.id} style={{ borderRadius: 18, padding: space.md, borderWidth: 1, borderColor: c.line, backgroundColor: m.from === 'staff' ? c.tint : c.surface }}><T v="small">{`${m.from === 'staff' ? 'PointMe' : t('you')}, ${date(m.createdAt)}`}</T><T>{m.body}</T></View>)}
        <ErrorNote code={failed} />
        {open ? <><Field label={t('contactMessage')} value={body} onChangeText={setBody} multiline maxLength={2000} /><Button title={t('send')} icon="send" tone="main" busy={busy} disabled={!body.trim()} onPress={() => void send()} /></>
          : <><Button title={t('writeAgain')} tone="main" onPress={() => setOpen(true)} />{x.status !== 'solved' ? <Button title={t('requestCancel')} tone="line" busy={busy} onPress={ask} /> : null}</>}</> : null}
    </Form>
  );
}
