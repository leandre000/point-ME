import { colors, LOCALE_NAMES, LOCALES, space, type MeView } from '@pointme/shared';
import { useState } from 'react';
import { Image, KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CodeForm, GoogleButton } from '@/components/sign-in';
import { Button, Chip, ErrorNote, Field, Notice, T } from '@/components/ui';
import { api } from '@/lib/api';
import { useAction } from '@/lib/hooks';
import { useSession } from '@/lib/session';
import { useSite } from '@/lib/site';

export default function Login() {
  const { me, setMe, locale, setLocale, t } = useSession();
  const { busy, error, run } = useAction();
  const site = useSite();
  const [kind, setKind] = useState<'phone' | 'email'>('phone');
  const [name, setName] = useState('');
  const [sent, setSent] = useState(false);
  const first = !me && !sent;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.white }}><KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}><ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: space.lg, gap: space.lg }}>
      <Image source={require('../../assets/icon.png') as number} style={{ width: 72, height: 72, borderRadius: 18 }} accessibilityLabel="PointMe" />
      <View style={{ gap: space.sm }}><T v="title">{t(me ? 'askName' : sent ? 'enterCode' : 'tagline')}</T>{first ? <T>{t('intro')}</T> : null}</View>
      {me || !sent ? <View accessibilityLabel={t('language')} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>{LOCALES.map((l) => <Chip key={l} label={LOCALE_NAMES[l]} on={locale === l} onPress={() => setLocale(l)} />)}</View> : null}
      {me ? <><Field label={t('yourName')} value={name} onChangeText={setName} autoComplete="name" maxLength={60} /><ErrorNote code={error} /><Button title={t('getStarted')} tone="main" busy={busy} disabled={name.trim().length < 2} onPress={() => void run(async () => setMe(await api<MeView>('PATCH', '/me', { name, locale })))} /></> : <>
        {first && site.email ? <View accessibilityLabel={t('waysIn')} style={{ flexDirection: 'row', gap: space.sm }}><Chip label={t('byPhone')} on={kind === 'phone'} onPress={() => setKind('phone')} /><Chip label={t('byEmail')} on={kind === 'email'} onPress={() => setKind('email')} /></View> : null}
        <CodeForm key={kind} kind={kind} onSent={setSent} />
        {first && site.google ? <><T v="small" style={{ textAlign: 'center' }}>{t('or')}</T><GoogleButton mode="in" /></> : null}</>}
      {site.sandbox ? <Notice tone="info">{t('sandbox')}</Notice> : null}
    </ScrollView></KeyboardAvoidingView></SafeAreaView>
  );
}
