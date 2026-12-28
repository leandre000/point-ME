import { MAX_TALENTS, monthText, space, WEB_URL, type ExperienceInput, type ExperienceView, type MyProfileView, type StrengthStep } from '@pointme/shared';
import { useRouter, type Href } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, Share, Switch, View, type ScrollViewInstance } from 'react-native';
import { Icon } from '@/components/icon';
import { Endorsement, Link, Part, Report, Work } from '@/components/profile';
import { Button, Card, Chip, ErrorNote, Field, Form, T, Waiting } from '@/components/ui';
import { api } from '@/lib/api';
import { useAction, useApi } from '@/lib/hooks';
import { useColors } from '@/lib/look';
import { useSession } from '@/lib/session';

/** Steps with their own screen. The others are parts of this one. */
const SCREEN: Partial<Record<StrengthStep, Href>> = { photo: '/edit', languages: '/edit', id: '/verify' };
interface Props { p: MyProfileView; onDone: (p: MyProfileView) => void }

export default function Details() {
  const c = useColors();
  const router = useRouter();
  const { me, t } = useSession();
  const { data: p, setData, error, reload } = useApi<MyProfileView>('/me/profile');
  const view = useRef<ScrollViewInstance>(null);
  const parts = useRef<Partial<Record<string, number>>>({});
  const at = (key: string) => ({ onLayout: (e: { nativeEvent: { layout: { y: number } } }) => { parts.current[key] = e.nativeEvent.layout.y; } });
  const pad = { padding: space.lg, gap: space.md, paddingBottom: 60 };
  if (!me?.worker) return <Form contentContainerStyle={pad}><T v="title">{t('pfTitle')}</T><T>{t('workerFirst')}</T><Button title={t('offerSkills')} tone="main" onPress={() => router.replace('/worker')} /></Form>;
  if (!p) return <View style={pad}><T v="title">{t('pfTitle')}</T><Waiting error={error} retry={reload} /></View>;
  const next = p.strength.next;
  const go = (step: StrengthStep) => { const screen = SCREEN[step]; if (screen) router.push(screen); else view.current?.scrollTo({ y: parts.current[step === 'talents' ? 'about' : step] ?? 0, animated: true }); };
  return (
    <Form view={view} contentContainerStyle={pad}><T v="title">{t('pfTitle')}</T><T>{t('pfIntro')}</T>
      <Card style={{ gap: 12 }}><T v="h2">{next ? t('pfStrength', { n: p.strength.percent }) : t('pfComplete')}</T>
        <View accessible={false} style={{ height: 12, borderRadius: 6, backgroundColor: c.background, overflow: 'hidden' }}><View style={{ height: 12, borderRadius: 6, width: `${p.strength.percent}%`, backgroundColor: c.accent }} /></View>
        {next ? <Button title={t(`pfNext_${next}`)} tone="main" onPress={() => go(next)} /> : null}<Button title={t('seeProfile')} tone="line" onPress={() => router.push({ pathname: '/person/[id]', params: { id: me.id } })} /></Card>
      <View {...at('about')}><About key={`${p.about}${p.talents.join()}`} p={p} onDone={setData} /></View>
      <View {...at('experience')}><Experience p={p} onDone={setData} /></View>
      <View {...at('endorsement')}><Endorsements p={p} onDone={setData} /></View>
      <Training p={p} onDone={setData} />
      <Public p={p} onDone={setData} />
    </Form>
  );
}

function About({ p, onDone }: Props) {
  const { t } = useSession();
  const { busy, error, run } = useAction();
  const [about, setAbout] = useState(p.about);
  const [talents, setTalents] = useState(p.talents);
  const [word, setWord] = useState('');
  const withWord = word.trim().length >= 2 && talents.length < MAX_TALENTS ? [...new Set([...talents, word.trim()])] : talents;
  const add = () => { setTalents(withWord); setWord(''); };
  return (
    <Part title={t('pfAbout')}><Field label={t('pfAboutHint')} value={about} onChangeText={setAbout} maxLength={600} multiline style={{ minHeight: 110, textAlignVertical: 'top' }} />
      <View><T v="strong">{t('pfTalents')}</T><T v="small">{t('pfTalentsHint', { n: MAX_TALENTS })}</T></View>
      {talents.length ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>{talents.map((s) => <Chip key={s} label={s} hint={`${t('remove')}: ${s}`} icon="close" on={false} onPress={() => setTalents(talents.filter((x) => x !== s))} />)}</View> : null}
      {talents.length < MAX_TALENTS ? <><Field label={t('pfTalentNew')} value={word} onChangeText={setWord} maxLength={40} onSubmitEditing={add} returnKeyType="done" /><Button title={t('add')} icon="plus" tone="line" disabled={word.trim().length < 2} onPress={add} /></> : null}
      <ErrorNote code={error} /><Button title={t('save')} tone="main" busy={busy} onPress={() => void run(async () => onDone(await api<MyProfileView>('PUT', '/me/profile', { about, talents: withWord })))} /></Part>
  );
}

const thisMonth = () => new Date(Date.now() + 2 * 3_600_000).toISOString().slice(0, 7);
function Experience({ p, onDone }: Props) {
  const { t } = useSession();
  const c = useColors();
  const { busy, error, run } = useAction();
  const [open, setOpen] = useState<string | null>(null);
  const [e, setE] = useState<ExperienceInput>({ title: '', employer: '', from: thisMonth(), to: null, description: '' });
  const start = (x?: ExperienceView) => { setE({ title: x?.title ?? '', employer: x?.employer ?? '', from: x?.from ?? thisMonth(), to: x?.to ?? null, description: x?.description ?? '' }); setOpen(x?.id ?? 'new'); };
  const save = () => run(async () => { onDone(await (open === 'new' ? api<MyProfileView>('POST', '/me/experiences', e) : api<MyProfileView>('PUT', `/me/experiences/${open}`, e))); setOpen(null); });
  const remove = (id: string) => run(async () => onDone(await api<MyProfileView>('DELETE', `/me/experiences/${id}`)));
  return (
    <Part title={t('pfExperience')} note={t('pfByWorker')}>
      {open ? <>
        <Field label={t('pfJobTitle')} value={e.title} onChangeText={(title) => setE({ ...e, title })} maxLength={80} />
        <Field label={t('pfEmployer')} value={e.employer} onChangeText={(employer) => setE({ ...e, employer })} maxLength={80} />
        <MonthPicker label={t('pfFrom')} value={e.from} onChange={(from) => setE({ ...e, from })} />
        <View style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: space.md }}><T style={{ flex: 1 }}>{t('pfStill')}</T><Switch accessibilityLabel={t('pfStill')} value={e.to === null} trackColor={{ false: c.edge, true: c.accent }} thumbColor={c.surface} onValueChange={(on) => setE({ ...e, to: on ? null : thisMonth() })} /></View>
        {e.to ? <MonthPicker label={t('pfTo')} value={e.to} onChange={(to) => setE({ ...e, to })} /> : null}
        <Field label={`${t('pfWhat')} (${t('optional')})`} value={e.description} onChangeText={(description) => setE({ ...e, description })} maxLength={400} multiline />
        <ErrorNote code={error} /><Button title={t('save')} tone="main" busy={busy} disabled={e.title.trim().length < 2 || (e.to !== null && e.to < e.from)} onPress={() => void save()} /><Button title={t('goBack')} tone="line" onPress={() => setOpen(null)} />
      </> : <>
        {p.experience.map((x) => <View key={x.id}><Work e={x} /><View style={{ flexDirection: 'row', gap: space.lg }}><Link text={t('pfEdit')} label={`${t('pfEdit')}: ${x.title}`} onPress={() => start(x)} /><Link text={t('remove')} label={`${t('remove')}: ${x.title}`} disabled={busy} onPress={() => void remove(x.id)} /></View></View>)}
        <ErrorNote code={error} /><Button title={t('pfExperienceAdd')} icon="plus" tone="line" onPress={() => start()} /></>}
    </Part>
  );
}

/** A month or a year at a time. Easier with a thumb than typing, and it cannot hold a month that has not started. */
function MonthPicker({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const { t, locale } = useSession();
  const step = (months: number) => {
    const n = Number(value.slice(0, 4)) * 12 + Number(value.slice(5)) - 1 + months;
    const next = `${Math.floor(n / 12)}-${String((n % 12) + 1).padStart(2, '0')}`;
    onChange(next > thisMonth() ? thisMonth() : next < '1950-01' ? '1950-01' : next);
  };
  return <View style={{ gap: space.sm }}><T v="strong">{label}</T><T v="h2" live>{monthText(locale, value)}</T><Stepper label={`${label}: ${t('pfMonth')}`} text={t('pfMonth')} onStep={step} /><Stepper label={`${label}: ${t('pfYear')}`} text={t('pfYear')} onStep={(n) => step(n * 12)} /></View>;
}
function Stepper({ label, text, onStep }: { label: string; text: string; onStep: (n: 1 | -1) => void }) {
  const c = useColors();
  const button = (icon: 'minus' | 'plus', by: 1 | -1) => <Pressable accessibilityRole="button" accessibilityLabel={`${label} ${by > 0 ? '+1' : '-1'}`} onPress={() => onStep(by)} style={({ pressed }) => ({ width: 48, height: 48, borderRadius: 24, borderWidth: 1, borderColor: c.edge, backgroundColor: pressed ? c.tint : c.surface, alignItems: 'center', justifyContent: 'center' })}><Icon name={icon} /></Pressable>;
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><T style={{ flex: 1 }}>{text}</T>{button('minus', -1)}{button('plus', 1)}</View>;
}

function Endorsements({ p, onDone }: Props) {
  const { t } = useSession();
  const c = useColors();
  const { busy, error, run } = useAction();
  const act = (path: string) => void run(async () => onDone(await api<MyProfileView>('POST', path)));
  return (
    <Part title={t('pfEndorsements')} note={t('pfAskHint')}>
      {p.endorsements.map((e) => <View key={e.id} style={{ gap: space.sm, paddingBottom: space.sm }}><T v="small" style={e.status === 'waiting' ? { color: c.accent } : undefined}>{t(e.status === 'waiting' ? 'pfWaiting' : e.status === 'shown' ? 'pfShown' : 'pfHidden')}</T><Endorsement e={e} />
        {e.status === 'shown' ? null : <Button title={t('pfShow')} tone="main" busy={busy} onPress={() => act(`/me/endorsements/${e.id}/show`)} />}{e.status === 'hidden' ? null : <Button title={t('pfHide')} tone="line" busy={busy} onPress={() => act(`/me/endorsements/${e.id}/hide`)} />}<Report id={e.id} /></View>)}
      <ErrorNote code={error} />
      {p.endorseToken ? <><Button title={t('pfLinkSend')} icon="share" tone={p.endorsements.length ? 'line' : 'main'} onPress={() => void Share.share({ message: t('pfLinkText', { url: `${WEB_URL}/app/endorse/${p.endorseToken}` }) }).catch(() => undefined)} /><Link text={t('pfLinkNew')} disabled={busy} onPress={() => act('/me/endorse-link')} /></>
        : <Button title={t('pfLinkMake')} tone="main" busy={busy} onPress={() => act('/me/endorse-link')} />}
    </Part>
  );
}

function Training({ p, onDone }: Props) {
  const { t } = useSession();
  const { busy, error, run } = useAction();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [school, setSchool] = useState('');
  const [year, setYear] = useState('');
  const n = Number(year);
  const add = () => run(async () => { onDone(await api<MyProfileView>('POST', '/me/certificates', { name, school, year: n })); setOpen(false); setName(''); setSchool(''); setYear(''); });
  return (
    <Part title={t('pfTraining')} note={t('pfTrainingHint')}>
      {p.certificates.map((x) => <View key={x.id}><T v="strong">{x.name}</T><T v="small">{x.school}, {x.year}. {t(x.checked ? 'pfChecked' : 'pfNotChecked')}</T><Link text={t('remove')} label={`${t('remove')}: ${x.name}`} disabled={busy} onPress={() => void run(async () => onDone(await api<MyProfileView>('DELETE', `/me/certificates/${x.id}`)))} /></View>)}
      {open ? <><Field label={t('pfTrainingName')} value={name} onChangeText={setName} maxLength={100} /><Field label={t('pfSchool')} value={school} onChangeText={setSchool} maxLength={100} /><Field label={t('pfYear')} value={year} onChangeText={(v) => setYear(v.replace(/\D/g, ''))} keyboardType="number-pad" maxLength={4} /></> : null}
      <ErrorNote code={error} />
      {open ? <><Button title={t('save')} tone="main" busy={busy} disabled={name.trim().length < 2 || school.trim().length < 2 || n < 1950 || n > new Date().getFullYear()} onPress={() => void add()} /><Button title={t('goBack')} tone="line" onPress={() => setOpen(false)} /></> : <Button title={t('pfTrainingAdd')} icon="plus" tone="line" onPress={() => setOpen(true)} />}
    </Part>
  );
}

function Public({ p, onDone }: Props) {
  const { t } = useSession();
  const { busy, error, run } = useAction();
  const turn = (on: boolean) => void run(async () => onDone(await api<MyProfileView>('PUT', '/me/public', { on })));
  return (
    <Part title={t('pfPublic')} note={t('pfPublicHint')}><ErrorNote code={error} />
      {p.publicSlug ? <><Button title={t('pfPublicSend')} icon="share" tone="line" onPress={() => void Share.share({ message: t('pfPublicText', { url: `${WEB_URL}/p/${p.publicSlug}` }) }).catch(() => undefined)} /><Button title={t('pfPublicOff')} tone="danger" busy={busy} onPress={() => turn(false)} /></>
        : <Button title={t('pfPublicOn')} tone="line" busy={busy} onPress={() => turn(true)} />}
    </Part>
  );
}
