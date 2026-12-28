import { checkNeeded, fromKigali, getCategory, hoursText, momentText, space, toCheck, toKigali, type CategoryId, type PlaceView, type VerificationView } from '@pointme/shared';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { Icon } from '@/components/icon';
import { Button, Card, Chip, ErrorNote, Field, Form, Notice, T, Waiting } from '@/components/ui';
import { api } from '@/lib/api';
import { useAction, useApi } from '@/lib/hooks';
import { useColors } from '@/lib/look';
import { useSession } from '@/lib/session';

const STATUS = { none: 'checkNone', requested: 'checkRequested', booked: 'checkBooked', checked: 'checkChecked' } as const;
const HOURS = ['08', '10', '12', '14', '16', '18'];
/** The next ten days, as Kigali dates. */
const days = () => Array.from({ length: 10 }, (_, i) => toKigali(new Date(Date.now() + (i + 1) * 86_400_000)).slice(0, 10));

export default function Verify() {
  const c = useColors();
  const router = useRouter();
  const { me, t, locale } = useSession();
  const { data, setData, error, reload } = useApi<VerificationView>('/me/verification');
  const { busy, error: failed, run } = useAction();
  const [asking, setAsking] = useState(false);
  const pad = { padding: space.lg, gap: space.md, paddingBottom: 60 };
  const w = me?.worker;
  if (!w) return <Form contentContainerStyle={pad}><T v="title">{t('getVerified')}</T><T>{t('workerFirst')}</T><Button title={t('offerSkills')} tone="main" onPress={() => router.replace('/worker')} /></Form>;
  const need = toCheck(w);
  const licences = need.filter((s) => getCategory(s).needs === 'licence' && !w.licences.includes(s));
  const names = (list: CategoryId[]) => list.map((s) => getCategory(s).label[locale]).join(', ');
  const cancel = () => Alert.alert(t('confirmCancelCheck'), '', [{ text: t('goBack'), style: 'cancel' }, { text: t('cancelRequest'), style: 'destructive', onPress: () => void run(async () => setData(await api<VerificationView>('DELETE', '/me/verification'))) }]);
  const r = data?.request;
  const line = (icon: 'idCard' | CategoryId, text: string, note?: string) => <View key={text} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 }}><Icon name={icon} color={c.accent} /><View style={{ flex: 1 }}><T v="strong">{text}</T>{note ? <T v="small">{note}</T> : null}</View></View>;
  return (
    <Form contentContainerStyle={pad}><T v="title">{t('getVerified')}</T>
      <Card style={{ gap: 12 }}><T v="h2">{t('verifyStatus')}</T>
        {!data ? <Waiting error={error} retry={reload} /> : <>
          <T v="price" live>{t(STATUS[data.status])}</T>
          {data.status === 'requested' ? <T>{t('checkRequestedHint', { when: momentText(locale, r!.wantedAt) })}</T> : null}
          {data.status === 'booked' ? <><T v="strong">{momentText(locale, r!.meetAt!)}</T><T>{r!.place}</T></> : null}
          {data.status === 'checked' ? <T>{t('checkCheckedHint')}</T> : null}
          <ErrorNote code={failed} />
          {data.status === 'checked' ? null : asking ? <Ask data={data} onSent={(v) => { setData(v); setAsking(false); }} onClose={() => setAsking(false)} />
            : <><Button title={t(r ? 'changeTime' : 'askTime')} icon="calendar" tone={r ? 'line' : 'main'} onPress={() => setAsking(true)} />{r ? <Button title={t('cancelRequest')} tone="line" busy={busy} onPress={cancel} /> : null}</>}
        </>}
      </Card>
      {data?.status === 'checked' ? null : <>
        <Card style={{ gap: space.sm }}><T v="h2">{t('verifyWhy')}</T><T>{t('verifyWhyText')}</T></Card>
        <Card style={{ gap: space.sm }}><T v="h2">{t('verifyServices')}</T>{need.length ? need.map((s) => line(s, getCategory(s).label[locale], t(getCategory(s).needs === 'licence' && checkNeeded(s, w) ? 'needsLicence' : 'needsId'))) : <T>{t('verifyNoService')}</T>}</Card>
        <Card style={{ gap: space.sm }}><T v="h2">{t('verifyBring')}</T>{w.idVerified ? null : line('idCard', t('bringId'))}{licences.length ? line('idCard', t('bringLicence', { services: names(licences) })) : null}<T v="small">{t('verifyNoCopy')}</T></Card>
        {data ? <Card style={{ gap: space.sm }}><T v="h2">{t('verifyWhere')}</T>{data.places.length ? data.places.map((p) => <Where key={p.id} p={p} />) : <T>{t('verifyNoPlace')}</T>}</Card> : null}
      </>}
    </Form>
  );
}

function Where({ p }: { p: PlaceView }) {
  const { locale } = useSession();
  return <View accessible><T v="strong">{p.name}, {p.area}</T>{p.directions ? <T>{p.directions}</T> : null}<T v="small">{hoursText(locale, p)}</T></View>;
}

function Ask({ data, onSent, onClose }: { data: VerificationView; onSent: (v: VerificationView) => void; onClose: () => void }) {
  const { t, date } = useSession();
  const { busy, error, run } = useAction();
  const [day, setDay] = useState(() => days()[0]!);
  const [hour, setHour] = useState('10');
  const [place, setPlace] = useState(data.request?.placeId ?? data.places[0]?.id ?? '');
  const [wish, setWish] = useState(data.request?.wish ?? '');
  const row = { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm } as const;
  const send = () => run(async () => onSent(await api<VerificationView>('POST', '/me/verification', { wantedAt: fromKigali(`${day}T${hour}:00`), wish: wish.trim(), ...(place ? { placeId: place } : {}) })));
  return (
    <View style={{ gap: space.md }}><T v="strong">{t('whenSuits')}</T>
      <View style={row}>{days().map((d, i) => <Chip key={d} label={i ? date(fromKigali(`${d}T12:00`)) : t('tomorrow')} on={day === d} onPress={() => setDay(d)} />)}</View>
      <View style={row}>{HOURS.map((h) => <Chip key={h} label={`${h}:00`} on={hour === h} onPress={() => setHour(h)} />)}</View>
      {data.places.length ? <><T v="strong">{t('whichPlace')}</T><View style={row}>{data.places.map((p) => <Chip key={p.id} label={`${p.name}, ${p.area}`} on={place === p.id} onPress={() => setPlace(p.id)} />)}<Chip label={t('otherPlace')} on={!place} onPress={() => setPlace('')} /></View></> : null}
      {place ? null : <Field label={t('placeWish')} value={wish} onChangeText={setWish} maxLength={200} />}
      {data.places.length ? null : <Notice tone="info">{t('verifyNoPlace')}</Notice>}
      <ErrorNote code={error} /><Button title={t('sendRequest')} icon="send" tone="main" busy={busy} disabled={!place && wish.trim().length < 2} onPress={() => void send()} /><Button title={t('goBack')} tone="line" onPress={onClose} />
    </View>
  );
}
