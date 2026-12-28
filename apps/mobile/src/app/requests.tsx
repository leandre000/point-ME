import { REQUEST_FILTERS, REQUEST_FILTER_LABEL, requestLabel, requestsShown, space, ticketName, TOPIC_LABEL, type RequestFilter, type RequestRow } from '@pointme/shared';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Button, Chip, Empty, ErrorNote, Field, Form, Row, T, Waiting } from '@/components/ui';
import { useApi } from '@/lib/hooks';
import { useSession } from '@/lib/session';

/** Only what tells one request from another. The messages open on the screen of the request. */
export default function Requests() {
  const router = useRouter();
  const { t, date } = useSession();
  const { data, error, reload } = useApi<RequestRow[]>('/support/requests');
  const [show, setShow] = useState<RequestFilter>('all');
  const [q, setQ] = useState('');
  const rows = requestsShown(data ?? [], show, q);
  return (
    <Form contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: 60 }}><T v="title">{t('myRequests')}</T>
      {data ? <ErrorNote code={error} /> : <Waiting error={error} retry={reload} />}
      {data?.length === 0 ? <Empty title={t('myRequests')}>{t('noRequests')}</Empty> : null}
      {data?.length ? <><Field label={t('requestFind')} placeholder="PM-0042" value={q} onChangeText={setQ} maxLength={12} autoCapitalize="characters" />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>{REQUEST_FILTERS.map((x) => <Chip key={x} label={t(REQUEST_FILTER_LABEL[x])} on={x === show} onPress={() => setShow(x)} />)}</View>
        {rows.length ? <View>{rows.map((x) => <Row key={x.id} icon="chat" label={`${ticketName(x.number)}. ${t(TOPIC_LABEL[x.topic])}`} hint={[x.newAnswer ? t('newAnswer') : '', t(requestLabel(x)), date(x.createdAt)].filter(Boolean).join('. ')} onPress={() => router.push({ pathname: '/request/[number]', params: { number: String(x.number) } })} />)}</View> : <T v="small" live>{t('requestNone')}</T>}</> : null}
      {data ? <Button title={t('contactSupport')} tone="main" onPress={() => router.push('/contact')} /> : null}
    </Form>
  );
}
