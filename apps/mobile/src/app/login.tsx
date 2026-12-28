import { LOCALE_NAMES, LOCALES, space, type MeView } from '@pointme/shared';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { Image, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CodeForm, GoogleButton } from '@/components/sign-in';
import { Button, Chip, ErrorNote, Field, Form, Notice, Pim, T } from '@/components/ui';
import { api } from '@/lib/api';
import { setFirst } from '@/lib/first';
import { useAction } from '@/lib/hooks';
import { useColors } from '@/lib/look';
import { useSession } from '@/lib/session';
import { useSite } from '@/lib/site';

export default function Login() {
  const c = useColors();
  const { me, setMe, locale, setLocale, t } = useSession();
  const { busy, error, run } = useAction();
  const site = useSite();
  const router = useRouter();
  const [name, setName] = useState('');
  const [sent, setSent] = useState(false);
  // The account is ready, and one question is left.
  const [joined, setJoined] = useState<MeView | null>(null);
  const first = !me && !sent;
  const go = (to: Href | null) => { setFirst(to); setMe(joined); };
  if (joined) return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bar }}><Form style={{ backgroundColor: c.background }} contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: space.lg, gap: space.lg }}>
      <Pim mood="happy" /><View style={{ gap: space.sm }}><T v="title" style={{ textAlign: 'center' }}>{t('whatBrings')}</T><T style={{ textAlign: 'center' }}>{t('bothWays')}</T></View>
      <Button title={t('needHelp')} tone="main" onPress={() => go('/new')} /><Button title={t('wantWork')} tone="line" onPress={() => go('/worker')} /><Button title={t('lookAround')} tone="line" onPress={() => go(null)} />
    </Form></SafeAreaView>
  );
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bar }}><Form style={{ backgroundColor: c.background }} contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: space.lg, gap: space.lg }}>
      <Image source={require('../../assets/icon.png') as number} style={{ width: 72, height: 72, borderRadius: 18 }} accessibilityLabel="PointMe" />
      <View style={{ gap: space.sm }}><T v="title">{t(me ? 'askName' : sent ? 'enterCode' : 'tagline')}</T>{first ? <><T>{t('intro')}</T><T v="small">{t('signInHint')}</T></> : null}</View>
      {me || !sent ? <View accessibilityLabel={t('language')} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>{LOCALES.map((l) => <Chip key={l} label={LOCALE_NAMES[l]} on={locale === l} onPress={() => setLocale(l)} />)}</View> : null}
      {/* Before the first box, so it is read before anyone types. */}
      {site.sandbox ? <Notice tone="info">{t('sandbox')}</Notice> : null}
      {me ? <><Field label={t('yourName')} value={name} onChangeText={setName} autoComplete="name" maxLength={60} /><ErrorNote code={error} /><Button title={t('getStarted')} tone="main" busy={busy} disabled={name.trim().length < 2} onPress={() => void run(async () => setJoined(await api<MeView>('PATCH', '/me', { name, locale })))} /></> : <>
        <CodeForm onSent={setSent} />
        {first && site.google ? <><T v="small" style={{ textAlign: 'center' }}>{t('or')}</T><GoogleButton mode="in" /></> : null}</>}
      <Pressable accessibilityRole="link" onPress={() => router.push('/contact')} style={{ minHeight: 48, alignSelf: 'center', justifyContent: 'center', paddingHorizontal: space.md }}><T v="small" style={{ textDecorationLine: 'underline' }}>{t('contactSupport')}</T></Pressable>
    </Form></SafeAreaView>
  );
}
