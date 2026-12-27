import { space, type JobView } from '@pointme/shared';
import { useRouter } from 'expo-router';
import { RefreshControl, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Empty, ErrorNote, Heading, JobCard, T, Waiting } from '@/components/ui';
import { useApi, useLive } from '@/lib/hooks';
import { useSession } from '@/lib/session';

const RUNNING = ['open', 'matched', 'disputed'];
/** Every job of mine, asked for or worked on. What still runs comes first. */
export default function Jobs() {
  const router = useRouter();
  const { t } = useSession();
  const { data, error, reload } = useApi<JobView[]>('/jobs/mine');
  useLive(() => void reload());
  const card = (j: JobView) => <JobCard key={j.id} job={j} onPress={() => router.push({ pathname: '/job/[id]', params: { id: j.id } })} />;
  const now = data?.filter((j) => RUNNING.includes(j.status)) ?? [];
  const before = data?.filter((j) => !RUNNING.includes(j.status)) ?? [];
  return (
    <SafeAreaView style={{ flex: 1 }} edges={['top']}><ScrollView contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: space.xl }} refreshControl={<RefreshControl refreshing={false} onRefresh={() => void reload()} />}>
      <Heading>{t('yourJobs')}</Heading>
      {data ? <ErrorNote code={error} /> : <Waiting error={error} retry={reload} />}
      {now.map(card)}
      {data && !data.length ? <><Empty title={t('noJobsYet')}>{t('noJobsYetHint')}</Empty><Button title={t('getHelpNow')} tone="main" onPress={() => router.push('/new')} /></> : null}
      {before.length ? <><T v="h2">{t('jobsEarlier')}</T>{before.map(card)}</> : null}
    </ScrollView></SafeAreaView>
  );
}
