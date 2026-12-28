import { isToday, space, type AlertView } from '@pointme/shared';
import { useRouter } from 'expo-router';
import { Pressable, SectionList, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Icon } from '@/components/icon';
import { Button, Card, Empty, ErrorNote, Heading, T, Waiting } from '@/components/ui';
import { openAlert } from '@/lib/alert-open';
import { api } from '@/lib/api';
import { useAction, useApi, useLive } from '@/lib/hooks';
import { useColors } from '@/lib/look';
import { useSession } from '@/lib/session';

export default function Alerts() {
  const router = useRouter();
  const c = useColors();
  const { t, date, reload: reloadMe } = useSession();
  const { data, setData, error, reload } = useApi<AlertView[]>('/alerts');
  const all = useAction();
  useLive(() => { void reload(); void reloadMe().catch(() => undefined); });
  const list = data ?? [];
  const open = (a: AlertView) => {
    if (!a.read) { setData(list.map((x) => x.id === a.id ? { ...x, read: true } : x)); void api('POST', `/alerts/${a.id}/read`, {}).then(reloadMe).catch(() => undefined); }
    openAlert(a, (to) => { if (to !== '/alerts') router.push(to); });
  };
  const sections = [{ title: t('today'), data: list.filter((a) => isToday(a.createdAt)) }, { title: t('jobsEarlier'), data: list.filter((a) => !isToday(a.createdAt)) }].filter((s) => s.data.length);
  return (
    <SafeAreaView style={{ flex: 1 }} edges={['top']}><SectionList sections={sections} keyExtractor={(a) => a.id} stickySectionHeadersEnabled={false} contentContainerStyle={{ padding: space.md, gap: 12 }} refreshing={false} onRefresh={() => void reload()}
      ListHeaderComponent={<View style={{ gap: 12 }}><Heading>{t('alerts')}</Heading>{list.some((a) => !a.read) ? <Button title={t('markAllRead')} icon="check" tone="line" busy={all.busy} onPress={() => void all.run(async () => { await api('POST', '/alerts/read'); await Promise.all([reload(), reloadMe()]); })} /> : null}{data ? <ErrorNote code={all.error ?? error} /> : null}</View>}
      ListEmptyComponent={data ? <Empty title={t('alerts')}>{t('noAlerts')}</Empty> : <Waiting error={error} retry={reload} />}
      renderSectionHeader={({ section }) => <T v="h2" style={{ marginTop: space.sm }}>{section.title}</T>}
      renderItem={({ item: a }) => <Pressable accessibilityRole="button" accessibilityLabel={`${a.read ? '' : `${t('unread')}. `}${t(a.key, a.values)}. ${date(a.createdAt)}`} onPress={() => open(a)}><Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><Icon name={a.read ? 'bell' : 'bellFill'} color={a.read ? c.quiet : c.accent} /><View style={{ flex: 1 }}><T v={a.read ? 'body' : 'strong'}>{t(a.key, a.values)}</T><T v="small">{date(a.createdAt)}</T></View><Icon name="caret" size="sm" color={c.quiet} /></Card></Pressable>} /></SafeAreaView>
  );
}
