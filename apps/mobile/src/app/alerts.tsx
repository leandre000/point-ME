import { space, type AlertView } from '@pointme/shared';
import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { FlatList, Pressable } from 'react-native';
import { Card, Empty, ErrorNote, T, Waiting } from '@/components/ui';
import { api } from '@/lib/api';
import { useApi, useLive } from '@/lib/hooks';
import { useSession } from '@/lib/session';

export default function Alerts() {
  const router = useRouter();
  const { me, t, date, reload: reloadMe } = useSession();
  const { data, error, reload } = useApi<AlertView[]>('/alerts');
  useLive(() => { void reload(); void reloadMe().catch(() => undefined); });
  const unread = data ? (me?.unreadAlerts ?? 0) : 0;
  useEffect(() => { if (unread) void api('POST', '/alerts/read').then(reloadMe).catch(() => undefined); }, [unread, reloadMe]);
  return (
    <FlatList data={data ?? []} keyExtractor={(a) => a.id} contentContainerStyle={{ padding: space.lg, gap: 12 }} refreshing={false} onRefresh={() => void reload()}
      ListHeaderComponent={<><T v="title">{t('alerts')}</T>{data ? <ErrorNote code={error} /> : null}</>}
      ListEmptyComponent={data ? <Empty title={t('alerts')}>{t('noAlerts')}</Empty> : <Waiting error={error} retry={reload} />}
      renderItem={({ item: a }) => <Pressable accessibilityRole={a.jobId ? 'button' : undefined} disabled={!a.jobId} onPress={() => { if (a.jobId) router.push({ pathname: '/job/[id]', params: { id: a.jobId } }); }}><Card><T v={a.read ? 'body' : 'strong'}>{t(a.key, a.values)}</T><T v="small">{date(a.createdAt)}</T></Card></Pressable>} />
  );
}
