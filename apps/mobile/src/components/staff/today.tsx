import { getCategory, space, TODAY_NAMES, TREND_NAMES, waited, weeks, type TodayKey, type TodayView, type TrendKey } from '@pointme/shared';
import { useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';
import { Icon } from '@/components/icon';
import { StaffPage } from '@/components/staff';
import { Button, Card, T } from '@/components/ui';
import { openStaffPage } from '@/lib/alert-open';
import { useApi } from '@/lib/hooks';
import { useColors } from '@/lib/look';

/** Support and reports are dealt with here. The rest opens the full dashboard on the website. */
const PAGE: Record<Exclude<TodayKey, 'support' | 'reports'>, string> = { checks: '/admin/workers', late: '/admin/workers', endorsements: '/admin/endorsements', invites: '/admin/invites?state=checking', payments: '/admin/payments?status=failed', errors: '/admin/system' };

/** The first tab of staff. */
export function Today() {
  const c = useColors();
  const router = useRouter();
  const { data, error, reload } = useApi<TodayView>('/admin/today');
  const waiting = data?.waiting.filter((w) => w.count > 0) ?? [];
  const go = (key: TodayKey) => { if (key === 'support' || key === 'reports') router.navigate(`/${key}`); else openStaffPage(PAGE[key]); };
  return (
    <StaffPage title="Today" ready={Boolean(data)} error={error} reload={reload}>
      <T v="h2">Needs action</T>
      {waiting.length === 0 ? <Card><T v="strong">Nothing is waiting. Well done.</T></Card> : waiting.map((w) => (
        <Pressable key={w.key} accessibilityRole="button" onPress={() => go(w.key)}><Card style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}><T v="title">{String(w.count)}</T><View style={{ flex: 1 }}><T v="strong">{TODAY_NAMES[w.key]}</T>{w.since ? <T v="small">{`The oldest: ${waited(w.since)} ago`}</T> : null}</View><Icon name="caret" color={c.quiet} /></Card></Pressable>))}
      <T v="h2">Last 7 days</T>
      <Card>{(Object.keys(TREND_NAMES) as TrendKey[]).map((k) => { const n = weeks(data?.days ?? [], k); return <View key={k} style={{ flexDirection: 'row', alignItems: 'baseline', gap: space.sm }}><T style={{ flex: 1 }}>{TREND_NAMES[k]}</T><T v="strong">{String(n.now)}</T><T v="small">{`before: ${n.before}`}</T></View>; })}</Card>
      {data?.quiet.length ? <><T v="h2">Services with no worker nearby</T><Card>{data.quiet.map((q) => <T key={q.id}>{`${getCategory(q.id).label.en}: open jobs ${q.jobs}, people waiting ${q.waiting}`}</T>)}</Card></> : null}
      <Button title="Open the full dashboard" icon="globe" tone="line" onPress={() => openStaffPage('/admin')} />
    </StaffPage>
  );
}
