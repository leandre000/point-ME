import { ALERT_TYPES, LOCALE_NAMES, LOCALES, sessionsToShow, space, WEB_URL, type AlertType, type BlockedView, type MessageKey, type MeView, type SessionView } from '@pointme/shared';
import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, AppState, Linking, Switch, View } from 'react-native';
import { THEME_NAME } from './display';
import { WaysIn } from '@/components/sign-in';
import { Button, Card, Chip, ErrorNote, Form, Notice, Row, T, Waiting } from '@/components/ui';
import { api } from '@/lib/api';
import { enablePush, pushState } from '@/lib/device';
import { useAction, useApi } from '@/lib/hooks';
import { useColors, useLook } from '@/lib/look';
import { useSession } from '@/lib/session';

const LABEL: Record<AlertType, MessageKey> = { jobs: 'alertsJobs', offers: 'alertsOffers', messages: 'alertsMessages', reminders: 'alertsReminders' };

export default function Settings() {
  const { c, theme } = useLook();
  const router = useRouter();
  const { me, setMe, t, locale, setLocale } = useSession();
  const { busy, error, run } = useAction();
  if (!me) return null;
  const muted = me.mutedAlerts ?? [];
  return (
    <Form contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: 60 }}><T v="title">{t('settings')}</T><ErrorNote code={error} />
      <Card style={{ gap: 12 }}><T v="h2">{t('accountPrefs')}</T><T v="strong">{t('language')}</T><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>{LOCALES.map((l) => <Chip key={l} label={LOCALE_NAMES[l]} on={locale === l} onPress={() => void run(async () => { setMe(await api<MeView>('PATCH', '/me', { locale: l })); setLocale(l); })} />)}</View><View style={{ marginHorizontal: -space.md, marginBottom: -space.md }}><Row icon="design" label={t('display')} hint={t(THEME_NAME[theme])} onPress={() => router.push('/display')} /></View></Card>
      <Card style={{ gap: space.sm }}><T v="h2">{t('phoneAlerts')}</T><T v="small">{t('phoneAlertsHint')}</T><AlertsHere />
        {ALERT_TYPES.map((a) => <View key={a} style={{ minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: space.md }}><T style={{ flex: 1 }}>{t(LABEL[a])}</T><Switch accessibilityLabel={t(LABEL[a])} value={!muted.includes(a)} disabled={busy} trackColor={{ false: c.edge, true: c.accent }} thumbColor={c.surface} onValueChange={(on) => void run(async () => setMe(await api<MeView>('PATCH', '/me', { mutedAlerts: on ? muted.filter((x) => x !== a) : [...muted, a] })))} /></View>)}</Card>
      <WaysIn me={me} />
      <Devices />
      <Blocked />
      <Card style={{ gap: 12 }}><T v="h2">{t('about')}</T><T v="small">{t('version', { v: Constants.expoConfig?.version ?? '' })}</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>{/* The plain versions: no way from here to a page that sells plans (FR-46). */}
          <Chip label={t('help')} icon="help" on={false} onPress={() => router.push('/help')} /><Chip label={t('privacy')} icon="shield" on={false} onPress={() => void Linking.openURL(`${WEB_URL}/privacy?plain=1`)} /><Chip label={t('terms')} on={false} onPress={() => void Linking.openURL(`${WEB_URL}/terms?plain=1`)} /></View></Card>
    </Form>
  );
}

/** Shown only while this phone stays quiet. Looks again when the person comes back from the phone's settings. */
function AlertsHere() {
  const { t } = useSession();
  const { busy, error, run } = useAction();
  const [state, setState] = useState<Awaited<ReturnType<typeof pushState>>>(null);
  useEffect(() => {
    const look = () => void pushState().then(setState).catch(() => undefined);
    look();
    const front = AppState.addEventListener('change', (s) => { if (s === 'active') look(); });
    return () => front.remove();
  }, []);
  if (state !== 'off' && state !== 'blocked') return null;
  const press = () => run(async () => { if (state === 'blocked') await Linking.openSettings(); else { await enablePush(); setState(await pushState()); } });
  return <><Notice>{t('alertsOffHere')}</Notice><ErrorNote code={error} /><Button title={t('alertsTurnOn')} icon="bell" busy={busy} onPress={() => void press()} /></>;
}

const line = { gap: space.sm, paddingVertical: space.sm, borderTopWidth: 1 } as const;
function Devices() {
  const c = useColors();
  const { t, date } = useSession();
  const { data, error: loadError, reload } = useApi<SessionView[]>('/me/sessions');
  const { busy, error, run } = useAction();
  const end = (id?: string) => run(async () => { await api('DELETE', id ? `/me/sessions/${id}` : '/me/sessions'); await reload(); });
  const [all, setAll] = useState(false);
  const others = data?.filter((x) => !x.current) ?? [];
  const shown = sessionsToShow(data ?? [], all);
  const everywhere = () => Alert.alert(t('signOutOthers'), t('confirmOthers'), [{ text: t('goBack'), style: 'cancel' }, { text: t('signOut'), style: 'destructive', onPress: () => void end() }]);
  return (
    <Card><T v="h2">{t('devices')}</T><T v="small">{t(data && !others.length ? 'onlyHere' : 'devicesHint')}</T>
      {data ? <ErrorNote code={error ?? loadError} /> : <Waiting error={loadError} retry={reload} />}
      {shown.map((x) => { const name = x.device || t('unknownDevice'); return <View key={x.id} style={[line, { borderTopColor: c.line }]}><View><T v="strong">{name}</T><T v="small">{x.current ? t('thisDevice') : t('lastUsed', { when: date(x.lastUsed) })}</T></View>{x.current ? null : <Button title={`${t('signOut')}: ${name}`} tone="line" disabled={busy} onPress={() => void end(x.id)} />}</View>; })}
      {data && shown.length < data.length ? <Button title={t('showAll', { n: data.length })} tone="line" onPress={() => setAll(true)} /> : null}
      {others.length ? <Button title={t('signOutOthers')} icon="signOut" tone="danger" busy={busy} onPress={everywhere} /> : null}
    </Card>
  );
}

function Blocked() {
  const c = useColors();
  const { t } = useSession();
  const { data, setData, error: loadError, reload } = useApi<BlockedView[]>('/me/blocked');
  const { busy, error, run } = useAction();
  return (
    <Card><T v="h2">{t('blockedPeople')}</T>
      {data ? <ErrorNote code={error ?? loadError} /> : <Waiting error={loadError} retry={reload} />}
      {data?.length === 0 ? <T v="small">{t('noBlocked')}</T> : null}
      {data?.map((p) => <View key={p.id} style={[line, { borderTopColor: c.line }]}><Button title={t('unblock', { name: p.name })} tone="line" disabled={busy} onPress={() => void run(async () => { await api('DELETE', `/me/blocked/${p.id}`); setData(data.filter((x) => x.id !== p.id)); })} /></View>)}
    </Card>
  );
}
