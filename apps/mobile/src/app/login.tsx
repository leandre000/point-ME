import { colors, LOCALE_NAMES, LOCALES, space, type MeView, type Tokens } from '@pointme/shared';
import { useEffect, useState } from 'react';
import { BackHandler, Image, KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Chip, ErrorNote, Field, Notice, T } from '@/components/ui';
import { api, saveTokens } from '@/lib/api';
import { useAction } from '@/lib/hooks';
import { useSession } from '@/lib/session';
import { useSandbox } from '@/lib/site';

export default function Login() {
  const { me, setMe, reload, locale, setLocale, t } = useSession();
  const { busy, error, setError, run } = useAction();
  const sandbox = useSandbox();
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [sent, setSent] = useState(false);
  const askAgain = () => { setSent(false); setCode(''); setError(null); };
  // On Android, Back on the code step returns to the number instead of leaving the app.
  useEffect(() => {
    if (!sent || me) return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => { setSent(false); setCode(''); return true; });
    return () => back.remove();
  }, [sent, me]);
  const next = () => run(async () => {
    if (me) return setMe(await api<MeView>('PATCH', '/me', { name, locale }));
    if (!sent) { await api('POST', '/auth/otp', { phone }); return setSent(true); }
    await saveTokens(await api<Tokens>('POST', '/auth/verify', { phone, code }));
    await reload();
  });
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.white }}><KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}><ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: space.lg, gap: space.lg }}>
      <Image source={require('../../assets/icon.png') as number} style={{ width: 72, height: 72, borderRadius: 18 }} accessibilityLabel="PointMe" />
      <View style={{ gap: space.sm }}><T v="title">{t(me ? 'askName' : sent ? 'enterCode' : 'tagline')}</T>{!me && !sent ? <T>{t('intro')}</T> : null}</View>
      {!sent || me ? <View accessibilityLabel={t('language')} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>{LOCALES.map((l) => <Chip key={l} label={LOCALE_NAMES[l]} on={locale === l} onPress={() => setLocale(l)} />)}</View> : null}
      {me ? <Field label={t('yourName')} value={name} onChangeText={setName} autoComplete="name" maxLength={60} />
        : sent ? <Field label={t('codeSent', { phone })} value={code} onChangeText={(v) => setCode(v.replace(/\D/g, ''))} keyboardType="number-pad" autoComplete="sms-otp" textContentType="oneTimeCode" maxLength={6} autoFocus style={{ fontSize: 26, letterSpacing: 8 }} />
          : <Field label={t('phone')} value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" placeholder="078 000 0000" />}
      <ErrorNote code={error} />
      <Button title={t(me ? 'getStarted' : sent ? 'signIn' : 'sendCode')} tone="main" busy={busy} disabled={me ? name.trim().length < 2 : sent ? code.length !== 6 : phone.length < 9} onPress={() => void next()} />
      {sent && !me ? <Button title={t('otherNumber')} tone="line" onPress={askAgain} /> : null}
      {sandbox ? <Notice tone="info">{t('sandbox')}</Notice> : null}
    </ScrollView></KeyboardAvoidingView></SafeAreaView>
  );
}
