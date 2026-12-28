import { formatRwf, LOCALE_NAMES, nextLevel, space, SPOKEN_NAMES } from '@pointme/shared';
import { useRouter } from 'expo-router';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Appearance } from '@/components/appearance';
import { Button, Card, Face, Heading, levelKey, Row, T } from '@/components/ui';
import { signOut } from '@/lib/api';
import { useColors } from '@/lib/look';
import { useSession } from '@/lib/session';

/** Everything about me, one tap away. Each row opens one screen with one job. */
export default function Account() {
  const router = useRouter();
  const c = useColors();
  const { me, t, locale, date } = useSession();
  if (!me) return null;
  const w = me.worker;
  const next = w ? nextLevel(w.trustLevel) : null;
  const about = [me.area, (me.languages ?? []).map((x) => SPOKEN_NAMES[x]).join(', ')].filter(Boolean).join('. ');
  return (
    <SafeAreaView style={{ flex: 1 }} edges={['top']}><ScrollView contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: 60 }}><Heading>{t('account')}</Heading>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}><Face id={me.id} name={me.name} photo={me.photo} size={72} /><View style={{ flex: 1 }}><T v="h2">{me.name}</T><T v="small">{me.loginEmail ?? ''}</T></View></View>
      {w ? <Card style={{ gap: 12 }}><View><T v="small">{t('thisWeek')}</T><T v="price">{formatRwf(me.week.earned)}</T><T v="small">{t('jobsDone', { n: me.week.jobs })}</T></View>
        <T v="strong">{t(levelKey(w.trustLevel))}</T>
        {next ? <><T v="small">{t('nextLevel', { level: t(levelKey(next.level)) })}. {t('levelProgress', { n: w.jobsCompleted, goal: next.jobs })}. {t('levelNeeds', { rating: next.rating })}</T>
          <View style={{ height: 8, borderRadius: 4, backgroundColor: c.line, overflow: 'hidden' }}><View style={{ height: 8, borderRadius: 4, backgroundColor: c.accent, width: `${Math.min(100, Math.round((w.jobsCompleted / next.jobs) * 100))}%` }} /></View></> : null}
        <T v="small">{t('daysOff')}</T>
        {/* Status only: plans are not sold or linked from the app. See docs/technical/payments.md */}
        <T v="strong">{me.plan ? t('planActive', { date: date(me.plan.endsAt) }) : me.plansFree ? t('planFreeTitle') : t('freeLeft', { n: me.freeJobsLeft })}</T></Card> : null}
      <Card style={{ padding: 0, gap: 0, overflow: 'hidden' }}>
        <Row icon="user" label={t('editProfile')} hint={about} onPress={() => router.push('/edit')} />
        <Row icon="work" label={t(w ? 'editWorker' : 'offerSkills')} onPress={() => router.push('/worker')} />
        {w ? <Row icon="star" label={t('seeProfile')} onPress={() => router.push({ pathname: '/person/[id]', params: { id: me.id } })} /> : null}
        <Row icon="settings" label={t('settings')} hint={LOCALE_NAMES[locale]} onPress={() => router.push('/settings')} />
        <Row icon="shield" label={t('privacyData')} onPress={() => router.push('/privacy')} />
        <Row icon="chat" label={t('myRequests')} onPress={() => router.push('/requests')} />
        <Row icon="help" label={t('help')} onPress={() => router.push('/help')} />
      </Card>
      <Appearance small />
      <Button title={t('signOut')} icon="signOut" tone="line" onPress={() => void signOut()} />
    </ScrollView></SafeAreaView>
  );
}
