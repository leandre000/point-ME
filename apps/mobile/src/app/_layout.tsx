import { BricolageGrotesque_700Bold, useFonts } from '@expo-google-fonts/bricolage-grotesque';
import { Figtree_400Regular, Figtree_600SemiBold } from '@expo-google-fonts/figtree';
import { colors, space } from '@pointme/shared';
import * as Notifications from 'expo-notifications';
import { Stack, useRouter } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { View } from 'react-native';
import { Button, Pim, T } from '@/components/ui';
import { SessionProvider, useSession } from '@/lib/session';

void SplashScreen.preventAutoHideAsync();
function Screens() {
  const router = useRouter();
  const { me, start, begin, t } = useSession();
  const [fonts, fontError] = useFonts({ BricolageGrotesque_700Bold, Figtree_400Regular, Figtree_600SemiBold });
  const show = start !== 'loading' && (fonts || fontError);
  const signedIn = Boolean(me?.name);
  const tapped = Notifications.useLastNotificationResponse();
  const jobId = tapped?.notification.request.content.data?.['jobId'];
  useEffect(() => { if (show) void SplashScreen.hideAsync(); }, [show]);
  useEffect(() => { if (show && signedIn && typeof jobId === 'string') router.push({ pathname: '/job/[id]', params: { id: jobId } }); }, [show, signedIn, jobId, router]);
  if (!show) return null;
  if (start === 'offline') return <View style={{ flex: 1, justifyContent: 'center', padding: space.lg, gap: space.lg, backgroundColor: colors.mist }}><Pim /><T v="h2" style={{ textAlign: 'center' }}>{t('error.NETWORK')}</T><Button title={t('retry')} tone="main" onPress={() => void begin()} /></View>;
  return (
    <Stack screenOptions={{ headerShadowVisible: false, headerTitle: '', headerTintColor: colors.pine, headerStyle: { backgroundColor: colors.mist }, headerBackButtonDisplayMode: 'minimal', contentStyle: { backgroundColor: colors.mist } }}>
      {/* Without redirectTo the router picks the first open screen by its own order, and that was Help. */}
      <Stack.Protected guard={!signedIn} redirectTo="index"><Stack.Screen name="login" options={{ headerShown: false }} /></Stack.Protected>
      <Stack.Protected guard={signedIn} redirectTo="login">
        <Stack.Screen name="index" options={{ headerShown: false }} /><Stack.Screen name="new" /><Stack.Screen name="job/[id]" /><Stack.Screen name="person/[id]" /><Stack.Screen name="worker" /><Stack.Screen name="alerts" /><Stack.Screen name="profile" /><Stack.Screen name="edit" /><Stack.Screen name="settings" /><Stack.Screen name="privacy" />
      </Stack.Protected>
      <Stack.Screen name="help" />
      <Stack.Screen name="google" options={{ headerShown: false }} />
    </Stack>
  );
}
export default function Root() { return <SessionProvider><StatusBar style="dark" /><Screens /></SessionProvider>; }
