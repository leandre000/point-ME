import { atLeast, isStaff, type IconName } from '@pointme/shared';
import { Tabs } from 'expo-router/js-tabs';
import { Icon } from '@/components/icon';
import { font, tick } from '@/components/ui';
import { useColors } from '@/lib/look';
import { useSession } from '@/lib/session';

const icon = (plain: IconName, chosen: IconName) => function TabIcon({ focused, color }: { focused: boolean; color: unknown }) { return <Icon name={focused ? chosen : plain} color={color as string} />; };
const ICONS = { home: icon('home', 'homeFill'), jobs: icon('work', 'workFill'), alerts: icon('bell', 'bellFill'), account: icon('user', 'userFill'), support: icon('chat', 'chat'), reports: icon('warning', 'warning') };
/** Out of the bar. The screen itself still opens, for example from an alert. */
const hidden = { href: null } as const;

export default function TabBar() {
  const c = useColors();
  const { me, t } = useSession();
  const n = me?.unreadAlerts ?? 0;
  const staff = isStaff(me);
  return (
    <Tabs backBehavior={staff ? 'none' : 'firstRoute'} screenListeners={{ tabPress: tick }} screenOptions={{
      headerShadowVisible: false, headerTitleAlign: 'left', headerStyle: { backgroundColor: c.bar }, headerTitleStyle: { fontFamily: font.display, fontSize: 24, color: c.onBar }, sceneStyle: { backgroundColor: c.background }, tabBarHideOnKeyboard: true, tabBarActiveTintColor: c.barMark, tabBarInactiveTintColor: c.barQuiet,
      tabBarStyle: { backgroundColor: c.bar, borderTopColor: c.line }, tabBarLabelStyle: { fontFamily: font.bold, fontSize: 12 }, tabBarBadgeStyle: { backgroundColor: c.urgent, color: c.surface, fontFamily: font.bold },
    }}>
      <Tabs.Screen name="index" options={{ title: staff ? 'Today' : t('home'), headerTitle: staff ? 'Today' : 'PointMe', tabBarIcon: ICONS.home }} />
      <Tabs.Screen name="jobs" options={{ title: t('tabJobs'), headerTitle: t('yourJobs'), tabBarIcon: ICONS.jobs, ...(staff ? hidden : {}) }} />
      <Tabs.Screen name="alerts" options={{ title: t('alerts'), tabBarIcon: ICONS.alerts, tabBarBadge: n ? (n > 9 ? '9+' : n) : undefined, tabBarAccessibilityLabel: `${t('alerts')}: ${n}`, ...(staff ? hidden : {}) }} />
      {/* The small staff version, in English like every staff page. */}
      <Tabs.Screen name="support" options={{ title: 'Support', tabBarIcon: ICONS.support, ...(staff ? {} : hidden) }} />
      <Tabs.Screen name="reports" options={{ title: 'Reports', tabBarIcon: ICONS.reports, ...(me?.role && atLeast(me.role, 'admin') ? {} : hidden) }} />
      <Tabs.Screen name="profile" options={{ title: t('tabAccount'), headerTitle: t('account'), tabBarIcon: ICONS.account }} />
    </Tabs>
  );
}
