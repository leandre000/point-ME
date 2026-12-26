import { formatRwf, LOCALE_NAMES, LOCALES, nextLevel, space, SUPPORT_EMAIL, WEB_URL, type MeView } from '@pointme/shared';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Linking, Share, View } from 'react-native';
import { WaysIn } from '@/components/sign-in';
import { Button, Card, Chip, ErrorNote, Form, Field, levelKey, Notice, Person, T } from '@/components/ui';
import { api, clearTokens, signOut } from '@/lib/api';
import { useAction } from '@/lib/hooks';
import { useSession } from '@/lib/session';

export default function Profile() {
  const router = useRouter();
  const { me, setMe, t, locale, setLocale, date } = useSession();
  const { busy, error, run } = useAction();
  const [name, setName] = useState(me?.name ?? '');
  const [email, setEmail] = useState(me?.email ?? '');
  const [number, setNumber] = useState(me?.contactPhone ?? '');
  const [saved, setSaved] = useState(false);
  if (!me) return null;
  const w = me.worker;
  const next = w ? nextLevel(w.trustLevel) : null;
  const erase = () => Alert.alert(t('deleteAccount'), t('confirmDelete'), [{ text: t('goBack'), style: 'cancel' }, { text: t('deleteAccount'), style: 'destructive', onPress: () => void run(async () => { await api('DELETE', '/me'); await clearTokens(); setMe(null); }) }]);
  return (
    <Form contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: 60 }}><T v="title">{t('account')}</T>
      {w ? <Card style={{ gap: 12 }}><Person p={w} onPress={() => router.push({ pathname: '/person/[id]', params: { id: me.id } })} />
        <View><T v="small">{t('thisWeek')}</T><T v="price">{formatRwf(me.week.earned)}</T><T v="small">{t('jobsDone', { n: me.week.jobs })}</T></View>
        {next ? <T v="small">{t('nextLevel', { level: t(levelKey(next.level)) })}. {t('levelProgress', { n: w.jobsCompleted, goal: next.jobs })}. {t('levelNeeds', { rating: next.rating })}</T> : null}<T v="small">{t('daysOff')}</T>
        {/* Status only: plans are not sold or linked from the app. See docs/technical/payments.md */}
        <T v="strong">{me.plan ? t('planActive', { date: date(me.plan.endsAt) }) : t('freeLeft', { n: me.freeJobsLeft })}</T></Card> : null}
      <Button title={t(w ? 'editWorker' : 'offerSkills')} tone={w ? 'line' : 'main'} onPress={() => router.push('/worker')} />
      <T v="h2">{t('language')}</T><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>{LOCALES.map((l) => <Chip key={l} label={LOCALE_NAMES[l]} on={locale === l} onPress={() => void run(async () => { setMe(await api<MeView>('PATCH', '/me', { locale: l })); setLocale(l); })} />)}</View>
      <Field label={t('yourName')} value={name} onChangeText={setName} maxLength={60} autoComplete="name" /><Field label={t('contactNumber')} value={number} onChangeText={setNumber} keyboardType="phone-pad" autoComplete="tel" placeholder="078 000 0000" /><T v="small">{t('askContactHint')}</T><Field label={`${t('email')} (${t('optional')})`} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
      {saved ? <Notice tone="info">{t('saved')}</Notice> : null}<ErrorNote code={error} />
      <Button title={t('save')} busy={busy} disabled={name.trim().length < 2} onPress={() => { setSaved(false); void run(async () => { setMe(await api<MeView>('PATCH', '/me', { name, ...(email.trim() ? { email: email.trim() } : {}), ...(number.trim() ? { contactPhone: number } : {}) })); setSaved(true); }); }} />
      <WaysIn me={me} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>{/* The plain versions: no way from here to a page that sells plans (FR-46). */}
        <Chip label={t('help')} icon="help" on={false} onPress={() => void Linking.openURL(`mailto:${SUPPORT_EMAIL}`)} /><Chip label={t('privacy')} icon="shield" on={false} onPress={() => void Linking.openURL(`${WEB_URL}/privacy?plain=1`)} /><Chip label={t('terms')} on={false} onPress={() => void Linking.openURL(`${WEB_URL}/terms?plain=1`)} /></View>
      <Button title={t('exportData')} icon="download" tone="line" busy={busy} onPress={() => void run(async () => { await Share.share({ message: JSON.stringify(await api('GET', '/me/export'), null, 2) }); })} />
      <Button title={t('signOut')} icon="signOut" tone="line" onPress={() => void signOut()} /><Button title={t('deleteAccount')} icon="trash" tone="danger" onPress={erase} />
    </Form>
  );
}
