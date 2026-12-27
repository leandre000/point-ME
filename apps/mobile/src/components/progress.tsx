import { barText, EARNING_PERIODS, firstStep, formatRwf, levelSteps, nextLevel, space, type EarningPeriod, type EarningsView, type LevelStep, type MessageKey, type MeView } from '@pointme/shared';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useApi } from '@/lib/hooks';
import { useColors } from '@/lib/look';
import { useSession } from '@/lib/session';
import { Icon } from './icon';
import { Button, Card, levelKey, Pim, Switcher, T, tick, Waiting } from './ui';

type Worker = NonNullable<MeView['worker']>;
const LONG: Record<EarningPeriod, MessageKey> = { week: 'thisWeek', month: 'last30', all: 'allTimeLong' };

/** One bar for each day. A tap names it; the list below holds the same numbers. */
function Bars({ data }: { data: EarningsView }) {
  const c = useColors();
  const { t, locale } = useSession();
  const [at, setAt] = useState<number | null>(null);
  const [width, setWidth] = useState(1);
  const most = Math.max(...data.bars.map((b) => b.earned), 1);
  const name = (i: number) => barText(locale, data.bars[i]!.from, data.period);
  const last = data.bars.length - 1;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={`${t('earned')}: ${data.bars.flatMap((b, i) => b.earned ? `${name(i)} ${formatRwf(b.earned)}` : []).join(', ')}`} style={{ gap: 4 }}>
      <Pressable accessible={false} onLayout={(e) => setWidth(e.nativeEvent.layout.width)} onPress={(e) => setAt(Math.min(last, Math.max(0, Math.floor((e.nativeEvent.locationX / width) * data.bars.length))))} style={{ height: 80, flexDirection: 'row', alignItems: 'flex-end', gap: 2, borderBottomWidth: 1, borderColor: c.edge }}>
        {data.bars.map((b, i) => <View key={b.from} pointerEvents="none" style={{ flex: 1, alignItems: 'center' }}><View style={{ width: '100%', maxWidth: 24, height: b.earned ? Math.max(5, (b.earned / most) * 79) : 0, borderTopLeftRadius: 4, borderTopRightRadius: 4, backgroundColor: c.accent, opacity: at === null || at === i ? 1 : 0.5 }} /></View>)}
      </Pressable>
      {at !== null && data.bars[at] ? <T v="small" style={{ color: c.text }}>{name(at)}: {formatRwf(data.bars[at].earned)}</T> : <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T v="small">{name(0)}</T><T v="small">{name(last)}</T></View>}
    </View>
  );
}

function Earned() {
  const c = useColors();
  const router = useRouter();
  const { t, date } = useSession();
  const [period, setPeriod] = useState<EarningPeriod>('week');
  const [open, setOpen] = useState(false);
  const { data, error, reload } = useApi<EarningsView>(`/me/earnings?period=${period}`);
  const shown = data?.period === period ? data : null;
  return (
    <Card style={{ gap: 12 }}><T v="h2">{t('earned')}</T>
      <Switcher value={period} options={EARNING_PERIODS.map((p) => [p, t(({ week: 'days7', month: 'days30', all: 'allTime' } as const)[p])] as const)} onChange={setPeriod} />
      {!shown ? <Waiting error={error} retry={reload} /> : <>
        <View><T v="title">{formatRwf(shown.earned)}</T><T v="small">{t(LONG[period])}. {t('paidDirect')}</T></View>
        {shown.earned > 0 ? <Bars key={period} data={shown} /> : null}
        {shown.jobs === 0 ? <T v="small">{t('noneFinished')}</T> : <>
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => { tick(); setOpen(!open); }} style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: space.sm }}><T v="strong" style={{ flex: 1 }}>{t('finishedJobs', { n: shown.jobs })}</T><View style={{ transform: [{ rotate: open ? '-90deg' : '90deg' }] }}><Icon name="caret" size="sm" color={c.quiet} /></View></Pressable>
          {open ? shown.list.map((j) => <Pressable key={j.id} accessibilityRole="button" onPress={() => router.push({ pathname: '/job/[id]', params: { id: j.id } })} style={{ minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: 1, borderColor: c.line, paddingVertical: 8 }}><Icon name={j.category} color={c.accent} /><View style={{ flex: 1 }}><T v="strong" lines={1}>{j.title}</T><T v="small">{date(j.finishedAt)}</T></View><T v="strong">{formatRwf(j.price)}</T></Pressable>) : null}
        </>}
      </>}
    </Card>
  );
}

function HowLevels() {
  const c = useColors();
  const { t } = useSession();
  const [open, setOpen] = useState(false);
  return <View><Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)} style={{ minHeight: 48, justifyContent: 'center' }}><T v="strong" style={{ color: c.accent }}>{t('howLevels')}</T></Pressable>{open ? <><T v="small">{t('howLevelsText')}</T><T v="small" style={{ marginTop: 8 }}>{t('daysOff')}</T></> : null}</View>;
}

function Level({ me, w }: { me: MeView; w: Worker }) {
  const c = useColors();
  const router = useRouter();
  const { t } = useSession();
  const next = nextLevel(w.trustLevel);
  const say = (s: LevelStep) => s.kind === 'jobs' ? t('stepJobs', { n: s.have, goal: s.goal }) : s.kind === 'id' ? t('stepId') : t('stepRating', { rating: s.goal });
  const go: Record<LevelStep['kind'], Href> = { jobs: '/', id: '/worker', rating: { pathname: '/person/[id]', params: { id: me.id } } };
  return (
    <Card style={{ gap: 12 }}><T v="h2">{t('yourLevel')}</T>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><View style={{ width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: c.main }}><Icon name="starFill" color={c.onMain} /></View><View style={{ flex: 1 }}><T v="price">{t(levelKey(w.trustLevel))}</T><T v="small">{next ? t('nextLevel', { level: t(levelKey(next.level)) }) : t('topLevel')}</T></View></View>
      {levelSteps(w).map((s) => s.done
        ? <View key={s.kind} accessible accessibilityLabel={`${say(s)}: ${t('stepDone')}`} style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12 }}><Icon name="check" color={c.accent} /><T style={{ flex: 1 }}>{say(s)}</T></View>
        : <Pressable key={s.kind} accessibilityRole="button" accessibilityLabel={say(s)} onPress={() => { tick(); router.push(go[s.kind]); }} style={({ pressed }) => ({ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, borderWidth: 1, borderColor: c.edge, backgroundColor: pressed ? c.tint : c.surface })}><View style={{ width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: c.edge }} /><T v="strong" style={{ flex: 1 }}>{say(s)}</T><Icon name="caret" size="sm" color={c.quiet} /></Pressable>)}
      <HowLevels />
    </Card>
  );
}

/** Before the first finished job there is nothing to count, so this shows one thing to do. */
function Start({ w }: { w: Worker }) {
  const router = useRouter();
  const { t } = useSession();
  const step = firstStep(w);
  const [text, label, to] = ({ available: ['startAvailable', 'goAvailable', '/'], photo: ['startPhoto', 'addPhoto', '/edit'], id: ['startId', 'goId', '/worker'], jobs: ['startJobs', 'jobsNear', '/'] } as const)[step];
  return <Card style={{ gap: 12 }}><Pim mood="happy" /><T v="h2" style={{ textAlign: 'center' }}>{t('startTitle')}</T><T style={{ textAlign: 'center' }}>{t(text)}</T><Button title={t(label)} tone="main" onPress={() => router.push(to)} /><HowLevels /></Card>;
}

export function WorkProgress({ me }: { me: MeView }) {
  if (!me.worker) return null;
  return me.worker.jobsCompleted === 0 ? <Start w={me.worker} /> : <><Earned /><Level me={me} w={me.worker} /></>;
}
