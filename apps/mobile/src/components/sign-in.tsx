import { colors, space, type MeView, type Tokens } from '@pointme/shared';
import { useRouter, type Href } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { BackHandler, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { api, saveTokens } from '@/lib/api';
import { openGoogle } from '@/lib/google';
import { useAction } from '@/lib/hooks';
import { useSession } from '@/lib/session';
import { useSite } from '@/lib/site';
import { Button, Card, ErrorNote, Field, Form, T } from './ui';

/** Sends a code to a phone or an address and checks it. `add` puts the contact on the account that is signed in. */
export function CodeForm({ kind, add = false, onSent, onDone }: { kind: 'phone' | 'email'; add?: boolean; onSent?: (sent: boolean) => void; onDone?: () => void }) {
  const { t, reload } = useSession();
  const { busy, error, setError, run } = useAction();
  const [to, setTo] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const show = (on: boolean) => { setSent(on); setCode(''); setError(null); onSent?.(on); };
  // On Android, Back on the code step returns to the number instead of leaving the screen.
  useEffect(() => {
    if (!sent) return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => { setSent(false); setCode(''); onSent?.(false); return true; });
    return () => back.remove();
  }, [sent, onSent]);
  const next = () => run(async () => {
    const contact = { [kind]: to.trim() };
    if (!sent) { await api('POST', add ? '/me/contact' : '/auth/otp', contact); return show(true); }
    if (add) await api('POST', '/me/contact/verify', { ...contact, code }); else await saveTokens(await api<Tokens>('POST', '/auth/verify', { ...contact, code }));
    await reload();
    onDone?.();
  });
  return (
    <View style={{ gap: space.lg }}>
      {sent ? <Field key="code" label={t('codeSent', { phone: to.trim() })} value={code} onChangeText={(v) => setCode(v.replace(/\D/g, ''))} keyboardType="number-pad" autoComplete={kind === 'phone' ? 'sms-otp' : 'one-time-code'} textContentType="oneTimeCode" maxLength={6} autoFocus style={{ fontSize: 26, letterSpacing: 8 }} />
        : kind === 'phone' ? <Field key="phone" label={t('phone')} value={to} onChangeText={setTo} keyboardType="phone-pad" autoComplete="tel" placeholder="078 000 0000" />
          : <Field key="email" label={t('emailAddress')} value={to} onChangeText={setTo} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" maxLength={254} />}
      <ErrorNote code={error} />
      <Button title={t(!sent ? 'sendCode' : add ? 'confirmCode' : 'signIn')} tone="main" busy={busy} disabled={sent ? code.length !== 6 : kind === 'phone' ? to.length < 9 : !/^\S+@\S+\.\S+$/.test(to.trim())} onPress={() => void next()} />
      {sent ? <Button title={t('otherNumber')} tone="line" onPress={() => show(false)} /> : null}
    </View>
  );
}

const Mark = () => <Svg width={20} height={20} viewBox="0 0 48 48"><Path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" /><Path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" /><Path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" /><Path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" /></Svg>;
export function GoogleButton({ mode }: { mode: 'in' | 'add' }) {
  const { t } = useSession();
  const router = useRouter();
  const { busy, error, run } = useAction();
  const open = () => run(async () => { const url = await openGoogle(mode); if (url) router.push(url.replace('pointme://', '/') as Href); });
  return <View style={{ gap: space.sm }}><Button title={t('withGoogle')} mark={<Mark />} tone="line" busy={busy} onPress={() => void open()} /><ErrorNote code={error} /></View>;
}

/** Screens that lead to a phone call ask for a confirmed number first. */
export function NeedsPhone({ children }: { children: ReactNode }) {
  const { me, t } = useSession();
  if (!me || me.phone) return children;
  return <Form contentContainerStyle={{ padding: space.lg, gap: space.lg }}><T v="title">{t('confirmPhone')}</T><T>{t('confirmPhoneHint')}</T><CodeForm kind="phone" add /></Form>;
}

/** The ways into this account, with a button to add or change each one. */
export function WaysIn({ me }: { me: MeView }) {
  const { t } = useSession();
  const site = useSite();
  const [open, setOpen] = useState<'phone' | 'email' | null>(null);
  const row = (kind: 'phone' | 'email', label: string, value: string | null) => (
    <View key={kind} style={{ gap: space.md, paddingVertical: space.sm, borderTopWidth: 1, borderTopColor: colors.line }}>
      <View><T v="strong">{label}</T><T v="small">{value ?? t('notAdded')}</T></View>
      {open === kind ? <CodeForm kind={kind} add onDone={() => setOpen(null)} /> : null}
      {kind === 'phone' || site.email ? <Button title={open === kind ? t('goBack') : `${t(value ? 'change' : 'add')}: ${label}`} tone="line" onPress={() => setOpen(open === kind ? null : kind)} /> : null}
    </View>
  );
  const ways = [me.phone, me.loginEmail, me.google].filter(Boolean).length;
  return (
    <Card style={{ gap: space.sm }}><T v="h2">{t('waysIn')}</T>{ways < 2 && (site.email || site.google) ? <T v="small">{t('waysInHint')}</T> : null}
      {row('phone', t('byPhone'), me.phone)}
      {site.email || me.loginEmail ? row('email', t('byEmail'), me.loginEmail) : null}
      {site.google || me.google ? <View style={{ gap: space.md, paddingTop: space.sm, borderTopWidth: 1, borderTopColor: colors.line }}><View><T v="strong">Google</T><T v="small">{t(me.google ? 'connected' : 'notAdded')}</T></View>{me.google ? null : <GoogleButton mode="add" />}</View> : null}
    </Card>
  );
}
