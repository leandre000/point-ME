import { getCategory, hoursText, space, SPOKEN_NAMES, type IconName, type ProfileView } from '@pointme/shared';
import * as Haptics from 'expo-haptics';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Alert, ScrollView, View } from 'react-native';
import { Icon } from '@/components/icon';
import { Button, Card, ErrorNote, Notice, Person, T, Waiting } from '@/components/ui';
import { api } from '@/lib/api';
import { useAction, useApi } from '@/lib/hooks';
import { useColors } from '@/lib/look';
import { useSession } from '@/lib/session';

export default function Profile() {
  const c = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { me, t, locale, date, month } = useSession();
  const { busy, error: actError, run } = useAction();
  const { data: p, setData, error, reload } = useApi<ProfileView>(`/people/${id}`);
  if (!p) return <View style={{ padding: space.lg }}><Waiting error={error} retry={reload} /></View>;
  const facts: Array<[IconName, string]> = [];
  if (p.area) facts.push(['pin', p.area]);
  if (p.languages?.length) facts.push(['language', t('speaks', { list: p.languages.map((x) => SPOKEN_NAMES[x]).join(', ') })]);
  if (p.hours) facts.push(['clock', hoursText(locale, p.hours)]);
  const flip = () => run(async () => { await api(p.blocked ? 'DELETE' : 'PUT', `/me/blocked/${p.id}`); setData({ ...p, blocked: !p.blocked, saved: p.blocked && p.saved }); });
  const block = () => { if (p.blocked) void flip(); else Alert.alert(t('block', { name: p.name }), t('confirmBlock', { name: p.name }), [{ text: t('goBack'), style: 'cancel' }, { text: t('yes'), style: 'destructive', onPress: () => void flip() }]); };
  return (
    <ScrollView contentContainerStyle={{ padding: space.lg, gap: space.md }}><ErrorNote code={error ?? actError} />
      <Card style={{ gap: 12 }}><Person p={p} />{p.headline ? <T v="h2">{p.headline}</T> : null}<T>{t('jobsDone', { n: p.jobsCompleted })}. {t('memberSince', { when: month(p.memberSince) })}{p.idVerified ? `. ${t('idCheckedHint')}` : ''}</T>{p.skills.length ? <T v="small">{p.skills.map((s) => getCategory(s).label[locale]).join(', ')}</T> : null}{p.licences?.length ? <T v="strong">{t('licenceSeen', { list: p.licences.map((s) => getCategory(s).label[locale]).join(', ') })}</T> : null}
        {facts.map(([icon, text]) => <View key={icon} style={{ flexDirection: 'row', gap: space.sm }}><Icon name={icon} size="sm" color={c.accent} /><T style={{ flex: 1 }}>{text}</T></View>)}
        {p.blocked ? <Notice tone="info">{t('blockedNote')}</Notice> : null}
        {p.isWorker && p.id !== me?.id && !p.blocked ? <><Button title={t('askAgain', { name: p.name })} tone="main" onPress={() => router.push({ pathname: '/new', params: { ask: p.id } })} />
          <Button title={t(p.saved ? 'savedWorker' : 'saveWorker')} icon={p.saved ? 'heartFill' : 'heart'} tone="line" busy={busy} onPress={() => void run(async () => { await api(p.saved ? 'DELETE' : 'PUT', `/me/saved/${p.id}`); void Haptics.selectionAsync().catch(() => undefined); setData({ ...p, saved: !p.saved }); })} /></> : null}</Card>
      {p.done?.length ? <><T v="h2">{t('pastWork')}</T><Card>{p.done.map((d) => <View key={d.category} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 36 }}><Icon name={d.category} color={c.accent} /><T style={{ flex: 1 }}>{getCategory(d.category).label[locale]}</T><T v="small">{t('jobsDone', { n: d.jobs })}</T></View>)}</Card></> : null}
      <T v="h2">{t('reviews')}</T>{p.reviews.length ? null : <T v="small">{t('noReviews')}</T>}
      {p.reviews.map((r) => <Card key={r.id}><T v="strong">{t('starsOf', { n: r.stars })}</T><T v="small">{date(r.createdAt)}</T>{r.comment ? <T>{r.comment}</T> : null}</Card>)}
      {p.id !== me?.id ? <Button title={t(p.blocked ? 'unblock' : 'block', { name: p.name })} tone="line" busy={busy} onPress={block} /> : null}
    </ScrollView>
  );
}
