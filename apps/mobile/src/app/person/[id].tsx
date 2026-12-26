import { getCategory, space, type ProfileView } from '@pointme/shared';
import * as Haptics from 'expo-haptics';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ScrollView, View } from 'react-native';
import { Button, Card, ErrorNote, Person, T, Waiting } from '@/components/ui';
import { api } from '@/lib/api';
import { useAction, useApi } from '@/lib/hooks';
import { useSession } from '@/lib/session';

export default function Profile() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { me, t, locale, date, month } = useSession();
  const { busy, error: actError, run } = useAction();
  const { data: p, setData, error, reload } = useApi<ProfileView>(`/people/${id}`);
  if (!p) return <View style={{ padding: space.lg }}><Waiting error={error} retry={reload} /></View>;
  return (
    <ScrollView contentContainerStyle={{ padding: space.lg, gap: space.md }}><ErrorNote code={error ?? actError} />
      <Card style={{ gap: 12 }}><Person p={p} />{p.headline ? <T v="h2">{p.headline}</T> : null}<T>{t('jobsDone', { n: p.jobsCompleted })}. {t('memberSince', { when: month(p.memberSince) })}{p.idVerified ? `. ${t('idCheckedHint')}` : ''}</T>{p.skills.length ? <T v="small">{p.skills.map((s) => getCategory(s).label[locale]).join(', ')}</T> : null}{p.licences?.length ? <T v="strong">{t('licenceSeen', { list: p.licences.map((s) => getCategory(s).label[locale]).join(', ') })}</T> : null}
        {p.isWorker && p.id !== me?.id ? <><Button title={t('askAgain', { name: p.name })} tone="main" onPress={() => router.push({ pathname: '/new', params: { ask: p.id } })} />
          <Button title={t(p.saved ? 'savedWorker' : 'saveWorker')} icon={p.saved ? 'heartFill' : 'heart'} tone="line" busy={busy} onPress={() => void run(async () => { await api(p.saved ? 'DELETE' : 'PUT', `/me/saved/${p.id}`); void Haptics.selectionAsync().catch(() => undefined); setData({ ...p, saved: !p.saved }); })} /></> : null}</Card>
      <T v="h2">{t('reviews')}</T>{p.reviews.length ? null : <T v="small">{t('noReviews')}</T>}
      {p.reviews.map((r) => <Card key={r.id}><T v="strong">{t('starsOf', { n: r.stars })}</T><T v="small">{date(r.createdAt)}</T>{r.comment ? <T>{r.comment}</T> : null}</Card>)}
    </ScrollView>
  );
}
