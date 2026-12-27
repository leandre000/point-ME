import { space, type AlertView } from '@pointme/shared';
import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Icon } from '@/components/icon';
import { Card, Empty, ErrorNote, Heading, T, Waiting } from '@/components/ui';
import { api } from '@/lib/api';
import { useApi, useLive } from '@/lib/hooks';
import { useColors } from '@/lib/look';
import { useSession } from '@/lib/session';

export default function Alerts() {
  const router = useRouter();
  const c = useColors();
  const { me, t, date, reload: reloadMe } = useSession();
  const { data, error, reload } = useApi<AlertView[]>('/alerts');
  useLive(() => { void reload(); void reloadMe().catch(() => undefined); });
  const unread = data ? (me?.unreadAlerts ?? 0) : 0;
  useEffect(() => { if (unread) void api('POST', '/alerts/read').then(reloadMe).catch(() => undefined); }, [unread, reloadMe]);
  return (
    <SafeAreaView style={{ flex: 1 }} edges={['top']}><FlatList data={data ?? []} keyExtractor={(a) => a.id} contentContainerStyle={{ padding: space.lg, gap: 12 }} refreshing={false} onRefresh={() => void reload()}
      ListHeaderComponent={<><Heading>{t('alerts')}</Heading>{data ? <ErrorNote code={error} /> : null}</>}
      ListEmptyComponent={data ? <Empty title={t('alerts')}>{t('noAlerts')}</Empty> : <Waiting error={error} retry={reload} />}
      renderItem={({ item: a }) => <Pressable accessibilityRole={a.jobId || a.key === 'alertSupport' ? 'button' : undefined} disabled={!a.jobId && a.key !== 'alertSupport'} onPress={() => { if (a.key === 'alertSupport') router.push('/requests'); else if (a.jobId) router.push({ pathname: '/job/[id]', params: { id: a.jobId } }); }}><Card style={{ flexDirection: 'row', gap: 12 }}><Icon name={a.read ? 'bell' : 'bellFill'} color={a.read ? c.quiet : c.accent} /><View style={{ flex: 1 }}><T v={a.read ? 'body' : 'strong'}>{t(a.key, a.values)}</T><T v="small">{date(a.createdAt)}</T></View></Card></Pressable>} /></SafeAreaView>
  );
}
