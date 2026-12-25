import { colors, space, type MeView, type Tokens } from '@pointme/shared';
import { useState } from 'react';
import { Image, KeyboardAvoidingView, Platform, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Chip, Field, Notice, T } from '@/components/ui';
import { api, saveTokens } from '@/lib/api';
import { useAction } from '@/lib/hooks';
import { useSession } from '@/lib/session';

const LANGS = [['rw', 'Ikinyarwanda'], ['en', 'English'], ['fr', 'Français']] as const;
export default function Login() {
  const { me, setMe, reload } = useSession();
  const { busy, error, run } = useAction();
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [locale, setLocale] = useState<MeView['locale']>('rw');
  const [sent, setSent] = useState(false);
  const next = () => run(async () => {
    if (me) return setMe(await api<MeView>('PATCH', '/me', { name, locale }));
    if (!sent) { await api('POST', '/auth/otp', { phone }); return setSent(true); }
    await saveTokens(await api<Tokens>('POST', '/auth/verify', { phone, code }));
    await reload();
  });
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.white }}><KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, justifyContent: 'center', padding: space.lg, gap: space.lg }}>
      <Image source={require('../../assets/icon.png')} style={{ width: 72, height: 72, borderRadius: 18 }} accessibilityLabel="PointMe" />
      <T v="title">{me ? 'What should people call you?' : sent ? 'Enter your code' : 'Good hands, close by.'}</T>
      {me ? <><Field label="Your name" value={name} onChangeText={setName} autoComplete="name" autoFocus /><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>{LANGS.map(([id, l]) => <Chip key={id} label={l} on={locale === id} onPress={() => setLocale(id)} />)}</View></>
        : sent ? <Field label={`6-digit code sent to ${phone}`} value={code} onChangeText={setCode} keyboardType="number-pad" autoComplete="sms-otp" textContentType="oneTimeCode" maxLength={6} autoFocus style={{ fontSize: 26, letterSpacing: 8 }} />
          : <Field label="Phone number" value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" placeholder="078 000 0000" />}
      {error && <Notice>{error.message}</Notice>}
      <Button title={me ? 'Start' : sent ? 'Sign in' : 'Send code'} tone="main" busy={busy} disabled={me ? name.trim().length < 2 : sent ? code.length !== 6 : phone.length < 9} onPress={() => void next()} />
      {sent && !me && <Pressable accessibilityRole="button" onPress={() => { setSent(false); setCode(''); }} style={{ padding: 12, alignSelf: 'center' }}><T v="strong">Use another number</T></Pressable>}
    </KeyboardAvoidingView></SafeAreaView>
  );
}
