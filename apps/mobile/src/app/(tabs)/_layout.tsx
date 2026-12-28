import { isStaff } from '@pointme/shared';
import { Tabs } from 'expo-router/js-tabs';
import { font } from '@/components/ui';
import { useColors } from '@/lib/look';
import { useSession } from '@/lib/session';

/** The bar itself is in components/tab-bar.tsx, outside these screens, so it also stays under a job or a setting. */
export default function TabScreens() {
  const c = useColors();
  const { me, t } = useSession();
  const staff = isStaff(me);
  return (
    <Tabs tabBar={() => null} backBehavior={staff ? 'none' : 'firstRoute'} screenOptions={{ headerShadowVisible: false, headerTitleAlign: 'left', headerStyle: { backgroundColor: c.bar }, headerTitleStyle: { fontFamily: font.display, fontSize: 24, color: c.onBar }, sceneStyle: { backgroundColor: c.background } }}>
      <Tabs.Screen name="index" options={{ title: staff ? 'Today' : 'PointMe' }} /><Tabs.Screen name="jobs" options={{ title: t('yourJobs') }} /><Tabs.Screen name="alerts" options={{ title: t('alerts') }} />
      {/* The small staff version, in English like every staff page. */}
      <Tabs.Screen name="support" options={{ title: 'Support' }} /><Tabs.Screen name="reports" options={{ title: 'Reports' }} />
      <Tabs.Screen name="profile" options={{ title: t('account') }} />
    </Tabs>
  );
}
