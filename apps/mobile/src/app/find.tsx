import { getCategory, KIGALI, space, type SearchView } from '@pointme/shared';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Button, Card, ErrorNote, Field, Form, Person, Row, T, Waiting } from '@/components/ui';
import { useApi } from '@/lib/hooks';
import { useSession } from '@/lib/session';

/** One search for services and people, in any of the three languages. */
export default function Find() {
  const router = useRouter();
  const { me, t, locale } = useSession();
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  const at = me?.worker ?? KIGALI;
  const { data, error, reload } = useApi<SearchView>(q ? `/search?q=${encodeURIComponent(q)}&lat=${at.lat}&lng=${at.lng}` : null);
  const go = () => { const words = text.trim(); if (words.length > 1) setQ(words); };
  const nothing = data && !data.services.length && !data.workers.length;
  return (
    <Form contentContainerStyle={{ padding: space.md, gap: space.md, paddingBottom: 60 }}><T v="title">{t('findTitle')}</T>
      <Field label={t('search')} value={text} onChangeText={setText} placeholder={t('findHint')} autoCorrect={false} returnKeyType="search" onSubmitEditing={go} maxLength={60} autoFocus />
      <Button title={t('search')} icon="search" tone="main" disabled={text.trim().length < 2} onPress={go} />
      {q ? data ? <ErrorNote code={error} /> : <Waiting error={error} retry={reload} /> : null}
      {nothing ? <><T live>{t('findNone')}</T><Button title={t('needHelp')} tone="main" onPress={() => router.push('/new')} /></> : null}
      {data?.services.length ? <><T v="h2">{t('pfServices')}</T><Card style={{ padding: 0, gap: 0, overflow: 'hidden' }}>{data.services.map((id) => <Row key={id} icon={id} label={t('postFor', { service: getCategory(id).label[locale] })} onPress={() => router.push({ pathname: '/new', params: { kind: id } })} />)}</Card></> : null}
      {data && !nothing ? <View style={{ gap: space.md }}><T v="h2">{t('findWorkers')}</T>{data.workers.length ? data.workers.map((p) => <Card key={p.id}><Person p={p} onPress={() => router.push({ pathname: '/person/[id]', params: { id: p.id } })} /><T v="small">{p.skills.map((s) => getCategory(s).label[locale]).join(', ')}</T></Card>) : <T>{t('findNobody')}</T>}</View> : null}
    </Form>
  );
}
