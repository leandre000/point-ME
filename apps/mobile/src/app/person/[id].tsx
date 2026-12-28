import { getCategory, hoursText, space, SPOKEN_NAMES, type IconName, type ProfileView } from '@pointme/shared';
import * as Haptics from 'expo-haptics';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Alert, View } from 'react-native';
import { Icon } from '@/components/icon';
import { Endorsement, Part, Proof, Report, Tags, Work } from '@/components/profile';
import { Button, Card, ErrorNote, Face, Form, GoldBadge, levelKey, Notice, T, Waiting } from '@/components/ui';
import { api } from '@/lib/api';
import { useAction, useApi } from '@/lib/hooks';
import { useColors } from '@/lib/look';
import { useSession } from '@/lib/session';

/** The same parts in the same order as on the website. A part with nothing in it is left out. */
export default function Profile() {
  const c = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { me, t, locale, date, month } = useSession();
  const { busy, error: actError, run } = useAction();
  const { data: p, setData, error, reload } = useApi<ProfileView>(`/people/${id}`);
  if (!p) return <View style={{ padding: space.lg }}><Waiting error={error} retry={reload} /></View>;
  const own = p.id === me?.id;
  const names = (list: ProfileView['skills']) => list.map((s) => getCategory(s).label[locale]);
  const facts: Array<[IconName, string]> = [];
  if (p.area) facts.push(['pin', p.area]);
  facts.push(['checkCircle', `${t(levelKey(p.trustLevel))}. ${t('jobsDone', { n: p.jobsCompleted })}`]);
  if (p.idVerified) facts.push(['shieldFill', `${t('idChecked')}. ${t('idCheckedHint')}`]);
  if (p.ratingCount) facts.push(['starFill', t('rating', { avg: p.ratingAvg, n: p.ratingCount })]);
  if (p.hours) facts.push(['clock', hoursText(locale, p.hours)]);
  const flip = () => run(async () => { await api(p.blocked ? 'DELETE' : 'PUT', `/me/blocked/${p.id}`); setData({ ...p, blocked: !p.blocked, saved: p.blocked && p.saved }); });
  const block = () => { if (p.blocked) void flip(); else Alert.alert(t('block', { name: p.name }), t('confirmBlock', { name: p.name }), [{ text: t('goBack'), style: 'cancel' }, { text: t('yes'), style: 'destructive', onPress: () => void flip() }]); };
  return (
    <Form contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: 60 }}><ErrorNote code={error ?? actError} />
      <Card style={{ gap: 12 }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}><Face id={p.id} name={p.name} photo={p.photo} size={88} /><View style={{ flex: 1 }}><T v="h2">{p.name}</T>{p.headline ? <T>{p.headline}</T> : null}</View></View>
        {facts.map(([icon, text]) => <View key={icon} style={{ flexDirection: 'row', gap: space.sm }}><Icon name={icon} size="sm" color={c.accent} /><T style={{ flex: 1 }}>{text}</T></View>)}
        <T v="small">{t('memberSince', { when: month(p.memberSince) })}</T>
        {p.gold ? <><GoldBadge /><T v="small">{t('goldMeans')}</T></> : null}
        {p.blocked ? <Notice tone="info">{t('blockedNote')}</Notice> : null}
        {own ? <Button title={t('pfEdit')} tone="main" onPress={() => router.push(p.isWorker ? '/details' : '/edit')} /> : null}
        {p.isWorker && !own && !p.blocked ? <><Button title={t('askAgain', { name: p.name })} tone="main" onPress={() => router.push({ pathname: '/new', params: { ask: p.id } })} />
          <Button title={t(p.saved ? 'savedWorker' : 'saveWorker')} icon={p.saved ? 'heartFill' : 'heart'} tone="line" busy={busy} onPress={() => void run(async () => { await api(p.saved ? 'DELETE' : 'PUT', `/me/saved/${p.id}`); void Haptics.selectionAsync().catch(() => undefined); setData({ ...p, saved: !p.saved }); })} /></> : null}</Card>
      {p.about ? <Part title={t('pfAbout')}><T>{p.about}</T></Part> : null}
      {p.skills.length ? <Part title={t('pfServices')}><Tags list={names(p.skills)} />{p.licences?.length ? <T v="strong">{t('licenceSeen', { list: names(p.licences).join(', ') })}</T> : null}</Part> : null}
      {p.talents?.length ? <Part title={t('pfTalents')} note={t('pfByWorker')}><Tags list={p.talents} /></Part> : null}
      {p.experience?.length ? <Part title={t('pfExperience')} note={t('pfByWorker')}>{p.experience.map((e) => <Work key={e.id} e={e} />)}</Part> : null}
      {p.done?.length ? <Part title={t('pastWork')}>{p.done.map((d) => <View key={d.category} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 36 }}><Icon name={d.category} color={c.accent} /><T style={{ flex: 1 }}>{getCategory(d.category).label[locale]}</T><T v="small">{t('jobsDone', { n: d.jobs })}</T></View>)}</Part> : null}
      {p.endorsements?.length ? <Part title={t('pfEndorsements')}>{p.endorsements.map((e) => <View key={e.id}><Endorsement e={e} />{own ? null : <Report id={e.id} />}</View>)}</Part> : null}
      <Part title={t('reviews')}>{p.reviews.length ? null : <T v="small">{t('noReviews')}</T>}{p.reviews.map((r) => <View key={r.id}><T v="strong">{t('starsOf', { n: r.stars })}</T><T v="small">{date(r.createdAt)}</T>{r.comment ? <T>{r.comment}</T> : null}</View>)}</Part>
      {p.languages?.length ? <Part title={t('pfLanguages')}><T>{p.languages.map((x) => SPOKEN_NAMES[x]).join(', ')}</T></Part> : null}
      {p.certificates?.length ? <Part title={t('pfTraining')}>{p.certificates.map((x) => <View key={x.id}><T v="strong">{x.name}</T><T v="small">{x.school}, {x.year}</T><Proof ok={x.checked} text={t(x.checked ? 'pfChecked' : 'pfNotChecked')} /></View>)}</Part> : null}
      {own ? null : <Button title={t(p.blocked ? 'unblock' : 'block', { name: p.name })} tone="line" busy={busy} onPress={block} />}
    </Form>
  );
}
