import { BricolageGrotesque_700Bold, useFonts } from '@expo-google-fonts/bricolage-grotesque';
import { Figtree_400Regular, Figtree_600SemiBold } from '@expo-google-fonts/figtree';
import { isSlow, isStaff, space, watchSlow } from '@pointme/shared';
import * as Notifications from 'expo-notifications';
import { Stack, useRouter, type ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { View } from 'react-native';
import { AskPim } from '@/components/ask-pim';
import { TabBar } from '@/components/tab-bar';
import { Button, Pim, SupportMark, T } from '@/components/ui';
import { openAlert } from '@/lib/alert-open';
import { ALERT_TEST, AlertTest } from '@/lib/alert-test';
import { api } from '@/lib/api';
import { renewPush } from '@/lib/device';
import { LookProvider, useLook } from '@/lib/look';
import { tellProblem, watchProblems } from '@/lib/problem';
import { SessionProvider, useSession } from '@/lib/session';

void SplashScreen.preventAutoHideAsync();
watchProblems();
/** Over any screen while a request takes long. */
function WakingNote() {
  const { start, t } = useSession();
  const { c } = useLook();
  const slow = useSyncExternalStore(watchSlow, isSlow);
  return slow && start === 'ready' ? <View pointerEvents="none" style={{ position: 'absolute', left: space.lg, right: space.lg, bottom: 104, borderRadius: 18, padding: space.md, backgroundColor: c.text }}><T live style={{ color: c.background, textAlign: 'center' }}>{t('waking')}</T></View> : null;
}
function Screens() {
  const router = useRouter();
  const { me, start, begin, t, reload } = useSession();
  const { c } = useLook();
  const [fonts, fontError] = useFonts({ BricolageGrotesque_700Bold, Figtree_400Regular, Figtree_600SemiBold });
  const show = start !== 'loading' && (fonts || fontError);
  const slow = useSyncExternalStore(watchSlow, isSlow);
  const signedIn = Boolean(me?.name);
  const tapped = Notifications.useLastNotificationResponse();

  useEffect(() => { if (show || (fonts && slow)) void SplashScreen.hideAsync(); }, [show, fonts, slow]);
  useEffect(() => { if (signedIn) void renewPush().catch(() => undefined); }, [signedIn]);
  // A tap on a locked phone may start the app, so it waits until someone is signed in. The date tells two taps apart.
  const done = useRef(0);
  useEffect(() => {
    if (!show || !signedIn || !tapped || done.current === tapped.notification.date) return;
    done.current = tapped.notification.date;
    const text = (name: string) => { const v = tapped.notification.request.content.data?.[name]; return typeof v === 'string' ? v : ''; };
    if (text('alertId')) void api('POST', `/alerts/${text('alertId')}/read`, {}).then(reload).catch(() => undefined);
    openAlert({ key: text('key'), jobId: text('jobId') || null, values: { kind: text('kind'), n: text('n') } }, (to) => router.push(to));
  }, [show, signedIn, tapped, router, reload]);
  if (!show) return fonts && slow ? <View style={{ flex: 1, justifyContent: 'center', padding: space.lg, gap: space.lg, backgroundColor: c.background }}><Pim /><T v="h2" style={{ textAlign: 'center' }} live>{t('waking')}</T></View> : null;
  if (start === 'offline') return <View style={{ flex: 1, justifyContent: 'center', padding: space.lg, gap: space.lg, backgroundColor: c.background }}><Pim /><T v="h2" style={{ textAlign: 'center' }}>{t('error.NETWORK')}</T><Button title={t('retry')} tone="main" onPress={() => void begin()} /></View>;
  return <View style={{ flex: 1, backgroundColor: c.background }}>
    <View style={{ flex: 1 }}><Stack screenOptions={{ headerShadowVisible: false, headerTitle: '', headerTintColor: c.onBar, headerStyle: { backgroundColor: c.bar }, headerBackButtonDisplayMode: 'minimal', contentStyle: { backgroundColor: c.background }, headerRight: () => <SupportMark /> }}>
      {/* Without redirectTo the router picks the first open screen by its own order, and that was Help. */}
      <Stack.Protected guard={!signedIn} redirectTo="(tabs)"><Stack.Screen name="login" options={{ headerShown: false }} /></Stack.Protected>
      <Stack.Protected guard={signedIn} redirectTo="login">
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} /><Stack.Screen name="job/[id]" /><Stack.Screen name="person/[id]" /><Stack.Screen name="edit" /><Stack.Screen name="settings" /><Stack.Screen name="display" /><Stack.Screen name="privacy" /><Stack.Screen name="requests" /><Stack.Screen name="request/[number]" />
      </Stack.Protected>
      {/* What people do for themselves. The server refuses staff accounts here too. */}
      <Stack.Protected guard={signedIn && !isStaff(me)} redirectTo="(tabs)"><Stack.Screen name="new" /><Stack.Screen name="worker" /><Stack.Screen name="verify" /><Stack.Screen name="details" /><Stack.Screen name="invite" /><Stack.Screen name="find" /></Stack.Protected>
      <Stack.Screen name="help" options={{ headerRight: undefined }} /><Stack.Screen name="contact" options={{ headerRight: undefined }} />
      <Stack.Screen name="google" options={{ headerShown: false }} />
    </Stack></View>
    <TabBar /><AskPim />{ALERT_TEST && signedIn ? <AlertTest /> : null}
  </View>;
}
function Bar() { return <StatusBar style={useLook().bar === 'dark' ? 'light' : 'dark'} />; }
export default function Root() { return <LookProvider><SessionProvider><Bar /><Screens /><WakingNote /></SessionProvider></LookProvider>; }

/** Instead of an empty screen when a part of the app breaks. */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) { return <LookProvider><SessionProvider><Broken error={error} retry={retry} /></SessionProvider></LookProvider>; }
function Broken({ error, retry }: ErrorBoundaryProps) {
  const { t } = useSession();
  const { c } = useLook();
  useEffect(() => { tellProblem(error); void SplashScreen.hideAsync(); }, [error]);
  return <View style={{ flex: 1, justifyContent: 'center', padding: space.lg, gap: space.lg, backgroundColor: c.background }}><Pim /><T v="h2" style={{ textAlign: 'center' }} live>{t('error.UNKNOWN')}</T><Button title={t('retry')} onPress={() => void retry()} /></View>;
}
