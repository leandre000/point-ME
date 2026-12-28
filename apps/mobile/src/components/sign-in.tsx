import { PASSWORD_MIN, passwordProblem, space, SUPER_PASSWORD_MIN, type MeView, type Tokens } from '@pointme/shared';
import { useRouter, type Href } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { BackHandler, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { api, saveTokens } from '@/lib/api';
import { openGoogle } from '@/lib/google';
import { useAction } from '@/lib/hooks';
import { useColors } from '@/lib/look';
import { useSession } from '@/lib/session';
import { useSite } from '@/lib/site';
import { CodeField, PasswordField } from './password';
import { Button, Card, ErrorNote, Field, Form, Notice, T } from './ui';

const WAIT = 60; // The server sends one code a minute to each address.

const isEmail = (v: string) => /^\S+@\S+\.\S+$/.test(v);
/** What the code is for. `join` and `forgot` end the same way on the server: the code proves the address, then the password is kept. */
export type CodeWay = 'code' | 'join' | 'forgot' | 'add' | 'mine';
const DONE = { code: 'signIn', join: 'joinDone', forgot: 'savePassword', add: 'confirmCode', mine: 'savePassword' } as const;

/** Emails a code and checks it. `add` puts the address on the account that is signed in, `mine` gives that account a password. */
export function CodeForm({ way = 'code', email: start = '', min = PASSWORD_MIN, onEmail, onSent, onDone }: { way?: CodeWay; email?: string; min?: number; onEmail?: (email: string) => void; onSent?: (sent: boolean) => void; onDone?: () => void }) {
  const { t, locale, reload } = useSession();
  const { busy, error, setError, run } = useAction();
  const [to, setTo] = useState(start);
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [wait, setWait] = useState(0);
  useEffect(() => { if (!wait) return; const id = setTimeout(() => setWait(wait - 1), 1000); return () => clearTimeout(id); }, [wait]);
  const show = (on: boolean) => { setSent(on); setCode(''); setError(null); onSent?.(on); };
  // On Android, Back on the code step returns to the address instead of leaving the screen.
  useEffect(() => {
    if (!sent) return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => { setSent(false); setCode(''); onSent?.(false); return true; });
    return () => back.remove();
  }, [sent, onSent]);
  const email = to.trim();
  const asks = sent ? way === 'forgot' || way === 'mine' : way === 'join';
  const change = (v: string) => { setTo(v); onEmail?.(v); };
  const ask = async () => { await api('POST', way === 'add' || way === 'mine' ? '/me/contact' : '/auth/otp', { email, locale }); setWait(WAIT); show(true); };
  const next = () => run(async () => {
    // Said before a code is sent or used. The server decides again.
    const problem = asks ? passwordProblem(password, { email, min }) : null;
    if (problem) { setError(problem); return; }
    if (!sent) return ask();
    if (way === 'mine') await api('POST', '/me/password', { code, password });
    else if (way === 'add') await api('POST', '/me/contact/verify', { email, code });
    else await saveTokens(await (way === 'code' ? api<Tokens>('POST', '/auth/verify', { email, code }) : api<Tokens>('POST', '/auth/password/set', { email, code, password })));
    await reload();
    onDone?.();
  });
  const ready = (sent ? code.length === 6 : isEmail(email)) && (!asks || password.length > 0);
  const enter = () => { if (ready && !busy) void next(); };
  return (
    <View style={{ gap: space.lg }}>
      {sent ? <View key="code" style={{ gap: space.sm }}><CodeField label={t('codeSent', { to: email })} value={code} onChange={setCode} onEnter={enter} /><T v="small">{t('codeSpam')}</T></View>
        : way === 'mine' ? <T v="small">{t('forgotHint')}</T>
        : <Field key="email" label={t('emailAddress')} value={to} onChangeText={change} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" textContentType="emailAddress" maxLength={254} returnKeyType="send" onSubmitEditing={enter} />}
      {asks ? <PasswordField label={t(sent ? 'newPassword' : 'password')} value={password} onChange={setPassword} onEnter={enter} fresh min={min} /> : null}
      <ErrorNote code={error} />
      <Button title={t(sent ? DONE[way] : 'sendCode')} tone="main" busy={busy} disabled={!ready} onPress={() => void next()} />
      {sent ? <><Button title={wait ? t('sendAgainIn', { n: wait }) : t('sendAgain')} tone="line" disabled={Boolean(wait) || busy} onPress={() => void run(ask)} />{way === 'mine' ? null : <Button title={t('otherEmail')} tone="line" onPress={() => show(false)} />}</> : null}
    </View>
  );
}

/** Email and password. */
export function PasswordForm({ email, onEmail, onForgot }: { email: string; onEmail: (email: string) => void; onForgot: () => void }) {
  const { t, reload } = useSession();
  const { busy, error, run } = useAction();
  const [password, setPassword] = useState('');
  const ready = isEmail(email.trim()) && password.length > 0;
  const enter = () => { if (ready && !busy) void run(async () => { await saveTokens(await api<Tokens>('POST', '/auth/password', { email: email.trim(), password })); await reload(); }); };
  return (
    <View style={{ gap: space.lg }}>
      <Field label={t('emailAddress')} value={email} onChangeText={onEmail} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="username" textContentType="username" maxLength={254} returnKeyType="next" />
      <PasswordField label={t('password')} value={password} onChange={setPassword} onEnter={enter} />
      <ErrorNote code={error} />
      <Button title={t('signIn')} tone="main" busy={busy} disabled={!ready} onPress={enter} />
      <Button title={t('forgotPassword')} tone="line" onPress={onForgot} />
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

/** Screens that lead to a phone call ask for a number first. It is typed, not checked, and it never signs anyone in. */
export function NeedsContact({ children }: { children: ReactNode }) {
  const { me, setMe, t } = useSession();
  const { busy, error, run } = useAction();
  const [contactPhone, setNumber] = useState('');
  if (!me || me.contactPhone) return children;
  return <Form contentContainerStyle={{ padding: space.lg, gap: space.lg }}><T v="title">{t('askContact')}</T><T>{t('askContactHint')}</T><Field label={t('contactNumber')} value={contactPhone} onChangeText={setNumber} keyboardType="phone-pad" autoComplete="tel" placeholder="078 000 0000" /><ErrorNote code={error} /><Button title={t('continue')} tone="main" busy={busy} disabled={contactPhone.trim().length < 9} onPress={() => void run(async () => setMe(await api<MeView>('PATCH', '/me', { contactPhone })))} /></Form>;
}

/** The ways into this account, with a button to add or change each one. */
export function WaysIn({ me }: { me: MeView }) {
  const c = useColors();
  const { t } = useSession();
  const site = useSite();
  const [open, setOpen] = useState(false);
  const [setting, setSetting] = useState(false);
  const [saved, setSaved] = useState(false);
  return (
    <Card style={{ gap: space.sm }}><T v="h2">{t('waysIn')}</T>{!(me.loginEmail && me.google) && site.google ? <T v="small">{t('waysInHint')}</T> : null}
      <View style={{ gap: space.md, paddingVertical: space.sm, borderTopWidth: 1, borderTopColor: c.line }}>
        <View><T v="strong">{t('byEmail')}</T><T v="small">{me.loginEmail ?? t('notAdded')}</T></View>
        {open ? <CodeForm way="add" onDone={() => setOpen(false)} /> : null}
        <Button title={open ? t('goBack') : `${t(me.loginEmail ? 'change' : 'add')}: ${t('byEmail')}`} tone="line" onPress={() => setOpen(!open)} />
      </View>
      {me.hasPassword === undefined ? null : <View style={{ gap: space.md, paddingVertical: space.sm, borderTopWidth: 1, borderTopColor: c.line }}>
        <View><T v="strong">{t('password')}</T><T v="small">{t(me.hasPassword ? 'passwordOn' : me.loginEmail ? 'notAdded' : 'passwordNeedsEmail')}</T></View>
        {setting && me.loginEmail ? <CodeForm way="mine" email={me.loginEmail} min={me.role === 'super' ? SUPER_PASSWORD_MIN : PASSWORD_MIN} onDone={() => { setSetting(false); setSaved(true); }} /> : null}
        {saved ? <Notice tone="info">{t('passwordSaved')}</Notice> : null}
        {me.loginEmail ? <Button title={setting ? t('goBack') : `${t(me.hasPassword ? 'change' : 'add')}: ${t('password')}`} tone="line" onPress={() => { setSetting(!setting); setSaved(false); }} /> : null}
      </View>}
      {site.google || me.google ? <View style={{ gap: space.md, paddingTop: space.sm, borderTopWidth: 1, borderTopColor: c.line }}><View><T v="strong">Google</T><T v="small">{t(me.google ? 'connected' : 'notAdded')}</T></View>{me.google ? null : <GoogleButton mode="add" />}</View> : null}
    </Card>
  );
}
