import { BricolageGrotesque_700Bold, useFonts } from '@expo-google-fonts/bricolage-grotesque';
import { Figtree_400Regular, Figtree_600SemiBold } from '@expo-google-fonts/figtree';
import { colors } from '@pointme/shared';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SessionProvider, useSession } from '@/lib/session';

void SplashScreen.preventAutoHideAsync();
function Screens() {
  const { me, ready } = useSession();
  const [fonts, fontError] = useFonts({ BricolageGrotesque_700Bold, Figtree_400Regular, Figtree_600SemiBold });
  const show = ready && (fonts || fontError);
  useEffect(() => { if (show) void SplashScreen.hideAsync(); }, [show]);
  if (!show) return null;
  return (
    <Stack screenOptions={{ headerShadowVisible: false, headerTitle: '', headerTintColor: colors.pine, headerBackButtonDisplayMode: 'minimal', contentStyle: { backgroundColor: colors.mist } }}>
      <Stack.Protected guard={!me?.name}><Stack.Screen name="login" options={{ headerShown: false }} /></Stack.Protected>
      <Stack.Protected guard={Boolean(me?.name)}>
        <Stack.Screen name="index" options={{ headerShown: false }} /><Stack.Screen name="new" /><Stack.Screen name="job/[id]" /><Stack.Screen name="worker" /><Stack.Screen name="profile" />
      </Stack.Protected>
    </Stack>
  );
}
export default function Root() { return <SessionProvider><StatusBar style="dark" /><Screens /></SessionProvider>; }
