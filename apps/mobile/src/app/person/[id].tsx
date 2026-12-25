import { getCategory, space, type ProfileView } from '@pointme/shared';
import { useLocalSearchParams } from 'expo-router';
import { ScrollView, View } from 'react-native';
import { Card, ErrorNote, Person, T, Waiting } from '@/components/ui';
import { useApi } from '@/lib/hooks';
import { useSession } from '@/lib/session';

export default function Profile() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, locale, date } = useSession();
  const { data: p, error, reload } = useApi<ProfileView>(`/people/${id}`);
  if (!p) return <View style={{ padding: space.lg }}><Waiting error={error} retry={reload} /></View>;
  return (
    <ScrollView contentContainerStyle={{ padding: space.lg, gap: space.md }}><ErrorNote code={error} />
      <Card style={{ gap: 12 }}><Person p={p} />{p.headline ? <T v="h2">{p.headline}</T> : null}<T>{t('jobsDone', { n: p.jobsCompleted })}{p.idVerified ? `. ${t('idCheckedHint')}` : ''}</T>{p.skills.length ? <T v="small">{p.skills.map((s) => getCategory(s).label[locale]).join(', ')}</T> : null}</Card>
      <T v="h2">{t('reviews')}</T>{p.reviews.length ? null : <T v="small">{t('noReviews')}</T>}
      {p.reviews.map((r) => <Card key={r.id}><T v="strong">{t('starsOf', { n: r.stars })}</T><T v="small">{date(r.createdAt)}</T>{r.comment ? <T>{r.comment}</T> : null}</Card>)}
    </ScrollView>
  );
}
