import { atLeast, isStaff, type IconName } from '@pointme/shared';
import { usePathname, useRouter, type Href } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useKeyboard } from '@/lib/hooks';
import { useColors } from '@/lib/look';
import { useSession } from '@/lib/session';
import { Icon } from './icon';
import { font, tick } from './ui';

/** The room the bar takes, without the phone's own edge. */
export const BAR = 56;
const ROOTS = ['/', '/jobs', '/alerts', '/profile', '/support', '/reports'];
/** Before signing in there are no tabs. The chat with Pim lies over everything, as it does on the website. */
const WITHOUT = ['/login', '/google', '/help'];
/** Every screen belongs to exactly one tab. */
export function tabOf(path: string, staff = false): string {
  if (ROOTS.includes(path)) return path;
  if (/^\/(new|find|person)(\/|$)/.test(path)) return '/';
  if (path.startsWith('/job/')) return staff ? '/' : '/jobs';
  return '/profile';
}
/** Whether the bar is on the screen now. */
export function useBar(): boolean {
  const { me } = useSession();
  const path = usePathname();
  const keyboard = useKeyboard();
  return Boolean(me?.name) && !keyboard && !WITHOUT.includes(path);
}

/** Outside the screens, so it stays when a job or a setting opens, and the way home is always one tap. */
export function TabBar() {
  const c = useColors();
  const { me, t } = useSession();
  const router = useRouter();
  const path = usePathname();
  const bottom = useSafeAreaInsets().bottom;
  if (!useBar()) return null;
  const n = me?.unreadAlerts ?? 0;
  const staff = isStaff(me);
  const here = tabOf(path, staff);
  const tabs: Array<[string, string, IconName, IconName]> = staff
    ? [['/', 'Today', 'home', 'homeFill'], ['/support', 'Support', 'chat', 'chat'], ...(me?.role && atLeast(me.role, 'admin') ? [['/reports', 'Reports', 'warning', 'warning'] as [string, string, IconName, IconName]] : []), ['/profile', t('tabAccount'), 'user', 'userFill']]
    : [['/', t('home'), 'home', 'homeFill'], ['/jobs', t('tabJobs'), 'work', 'workFill'], ['/alerts', t('alerts'), 'bell', 'bellFill'], ['/profile', t('tabAccount'), 'user', 'userFill']];
  // Between tabs it switches. From an inner screen it goes back to the tab instead of piling up another one.
  const go = (to: string) => { tick(); if (path === to) return; if (ROOTS.includes(path)) router.navigate(to as Href); else router.dismissTo(to as Href); };
  return (
    <View accessibilityRole="tablist" style={{ flexDirection: 'row', backgroundColor: c.bar, borderTopWidth: 1, borderColor: c.line, paddingBottom: bottom }}>
      {tabs.map(([to, label, icon, chosen]) => { const on = here === to; const color = on ? c.barMark : c.barQuiet; const count = to === '/alerts' ? n : 0; return (
        <Pressable key={to} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={to === '/alerts' ? `${label}: ${n}` : label} onPress={() => go(to)} style={{ flex: 1, minHeight: BAR, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 2 }}>
          <View style={{ position: 'absolute', top: 0, left: 10, right: 10, height: 3, borderRadius: 2, backgroundColor: on ? c.barMark : 'transparent' }} />
          <Icon name={on ? chosen : icon} color={color} />
          <Text maxFontSizeMultiplier={1.4} numberOfLines={1} style={{ color, fontFamily: font.bold, fontSize: 12 }}>{label}</Text>
          {count ? <View style={{ position: 'absolute', top: 5, left: '54%', minWidth: 18, borderRadius: 9, paddingHorizontal: 4, alignItems: 'center', backgroundColor: c.urgent }}><Text maxFontSizeMultiplier={1.2} style={{ color: c.surface, fontFamily: font.bold, fontSize: 12, lineHeight: 18 }}>{count > 9 ? '9+' : count}</Text></View> : null}
        </Pressable>); })}
    </View>
  );
}
