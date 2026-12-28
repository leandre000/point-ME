import { isStaff, LOCALE_NAMES, space, SPOKEN_NAMES, WEB_URL } from '@pointme/shared';
import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { Alert, ScrollView, Share, View } from 'react-native';
import { Button, Card, Face, GoldBadge, Row, T } from '@/components/ui';
import { NewVersion } from '@/components/new-version';
import { WorkProgress } from '@/components/progress';
import { signOut } from '@/lib/api';
import { useLook } from '@/lib/look';
import { useSession } from '@/lib/session';
import { THEME_NAME } from '../display';

/** Everything about me, one tap away. Each row opens one screen with one job. */
export default function Account() {
  const router = useRouter();
  const { me, t, locale, date } = useSession();
  const { theme } = useLook();
  const leave = () => Alert.alert(t('signOutAsk'), undefined, [{ text: t('cancel'), style: 'cancel' }, { text: t('signOut'), style: 'destructive', onPress: () => void signOut() }]);
  if (!me) return null;
  const staff = isStaff(me);
  const w = staff ? null : me.worker;
  const about = [me.area, (me.languages ?? []).map((x) => SPOKEN_NAMES[x]).join(', ')].filter(Boolean).join('. ');
  return (
    <ScrollView contentContainerStyle={{ padding: space.md, gap: space.md, paddingBottom: 60 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}><Face id={me.id} name={me.name} photo={me.photo} size={72} /><View style={{ flex: 1 }}><T v="h2">{me.name}</T><T v="small">{me.loginEmail ?? ''}</T></View></View>
      <NewVersion />
      {staff ? null : <WorkProgress me={me} />}
      {/* Status only: plans are not sold or linked from the app. See docs/technical/payments.md */}
      {w ? <Card><T v="strong">{me.plan ? t('planActive', { date: date(me.plan.endsAt) }) : me.plansFree ? t('planFreeTitle') : t('freeLeft', { n: me.freeJobsLeft })}</T></Card> : null}
      {me.gold && !staff ? <Card><GoldBadge /><T v="strong">{t('goldUntil', { date: date(me.gold.endsAt) })}</T></Card> : null}
      <Card style={{ padding: 0, gap: 0, overflow: 'hidden' }}>
        <Row icon="user" label={t('editProfile')} hint={about} onPress={() => router.push('/edit')} />
        {staff ? <Row icon="bell" label={t('alerts')} hint={me.unreadAlerts ? String(me.unreadAlerts) : ''} onPress={() => router.push('/alerts')} /> : null}
        {staff ? null : <Row icon="work" label={t(w ? 'editWorker' : 'offerSkills')} onPress={() => router.push('/worker')} />}
        {w ? <Row icon="star" label={t('pfTitle')} onPress={() => router.push('/details')} /> : null}
        {me.invites && !staff ? <Row icon="share" label={t('ivTitle')} onPress={() => router.push('/invite')} /> : null}
        <Row icon="settings" label={t('settings')} hint={LOCALE_NAMES[locale]} onPress={() => router.push('/settings')} />
        <Row icon="design" label={t('display')} hint={t(THEME_NAME[theme])} onPress={() => router.push('/display')} />
        <Row icon="shield" label={t('privacyData')} onPress={() => router.push('/privacy')} />
        <Row icon="chat" label={t('myRequests')} onPress={() => router.push('/requests')} />
        <Row icon="help" label={t('help')} onPress={() => router.push('/help')} />
        {staff ? null : <Row icon="star" label={t('rateTitle')} onPress={() => router.push('/rate')} />}
        <Row icon="share" label={t('shareApp')} onPress={() => void Share.share({ message: t('shareAppText', { url: `${WEB_URL}/get` }) }).catch(() => undefined)} />
      </Card>
      <Button title={t('signOut')} icon="signOut" tone="line" onPress={leave} />
      <T v="small" style={{ textAlign: 'center' }}>{t('version', { v: Constants.expoConfig?.version ?? '' })}</T>
    </ScrollView>
  );
}
