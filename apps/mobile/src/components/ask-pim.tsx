import { isStaff } from '@pointme/shared';
import type { HelpPage } from '@pointme/shared/help';
import { usePathname, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AppState, Image, Pressable, View, type ViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useKeyboard } from '@/lib/hooks';
import { useColors } from '@/lib/look';
import { covered, useBusy } from '@/lib/pim';
import { useSession } from '@/lib/session';
import { BAR, useBar } from './tab-bar';
import { T, tick } from './ui';

/** Forms, chats and the help panel itself. */
const QUIET = ['/new', '/worker', '/edit', '/contact', '/help', '/login', '/google', '/details'];
function pageOf(path: string, worker: boolean): HelpPage {
  if (path.startsWith('/job/')) return worker ? 'offer' : 'job';
  if (path.startsWith('/person/')) return 'person';
  if (path.startsWith('/request/')) return 'requests';
  const rest: Record<string, HelpPage> = { '/': worker ? 'work' : 'client', '/alerts': 'alerts', '/profile': 'account', '/settings': 'settings', '/privacy': 'privacy', '/requests': 'requests', '/worker': 'workerProfile' };
  return rest[path] ?? 'client';
}

/** One button on every screen after signing in. It steps aside for the keyboard, chats, forms and any button it would cover. */
export function AskPim() {
  const c = useColors();
  const { me, t } = useSession();
  const router = useRouter();
  const path = usePathname();
  const bottom = useSafeAreaInsets().bottom;
  const keyboard = useKeyboard();
  const busy = useBusy();
  const bar = useBar();
  const own = useRef<ViewInstance>(null);
  /** In a crowded place only the face stays. */
  const [size, setSize] = useState<'full' | 'face' | 'away'>('away');
  const full = useRef(0);
  const [lift, setLift] = useState(0);
  const now = useRef(0);
  const clear = size !== 'away';
  const possible = Boolean(me?.name) && !isStaff(me) && !keyboard && !busy && !QUIET.includes(path);
  useEffect(() => {
    setSize('away');
    if (!possible) return;
    const look = () => { if (AppState.currentState === 'active') own.current?.measureInWindow((x, y, width, height) => {
      if (width > 80) full.current = width; // Measured with its words. The right edge never moves.
      const box = (wide: number, up: number) => covered(path, { x: x + width - wide, y: y + now.current - up, width: wide, height });
      const put = (next: 'full' | 'face' | 'away', up: number) => { now.current = up; setSize(next); setLift(up); };
      void (async () => {
        if (!await box(full.current || width, 0)) { put('full', 0); return; }
        for (const up of [0, 64, 128, 192]) if (!await box(58, up)) { put('face', up); return; }
        put('away', 0);
      })();
    }); };
    const first = setTimeout(look, 60); const again = setInterval(look, 350);
    return () => { clearTimeout(first); clearInterval(again); };
  }, [possible, path]);
  if (!possible) return null;
  return (
    <View ref={own} collapsable={false} pointerEvents={clear ? 'auto' : 'none'} accessibilityElementsHidden={!clear} importantForAccessibility={clear ? 'auto' : 'no-hide-descendants'} style={{ position: 'absolute', right: 16, bottom: bottom + (bar ? BAR : 0) + 12 + lift, opacity: clear ? 1 : 0 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={t('askPim')} onPress={() => { tick(); router.push({ pathname: '/help', params: { page: pageOf(path, Boolean(me?.worker)) } }); }} style={({ pressed }) => ({ minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 6, paddingRight: size === 'face' ? 6 : 18, borderRadius: 28, borderWidth: 1, borderColor: c.line, backgroundColor: pressed ? c.tint : c.surface, elevation: 4, shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 8, shadowOffset: { width: 0, height: 3 } })}>
        <View style={{ width: 44, height: 44, borderRadius: 22, overflow: 'hidden' }}><Image source={require('../../assets/pim-happy.png') as number} accessible={false} style={{ position: 'absolute', left: -4, top: -3, width: 52, height: 61 }} /></View>
        {size === 'face' ? null : <T v="strong">{t('askPim')}</T>}
      </Pressable>
    </View>
  );
}
