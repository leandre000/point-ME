import { formatRwf, getCategory, jobStep, radius, space, type IconName, type JobStatus, type JobView, type MessageKey, type PersonView } from '@pointme/shared';
import * as Haptics from 'expo-haptics';
import { useEffect, useRef, type ReactNode, type RefObject } from 'react';
import { ActivityIndicator, Image, Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type ScrollViewInstance, type ScrollViewProps, type StyleProp, type TextInputProps, type TextStyle, type ViewInstance, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withSpring, withTiming } from 'react-native-reanimated';
import { faceSource, photoSource } from '@/lib/api';
import { useColors } from '@/lib/look';
import { useKeepClear } from '@/lib/pim';
import { useSession } from '@/lib/session';
import { useRouter } from 'expo-router';
import { Icon, IconTile } from './icon';

export const font = { display: 'BricolageGrotesque_700Bold', body: 'Figtree_400Regular', bold: 'Figtree_600SemiBold' };
const type: Record<'title' | 'h2' | 'price' | 'body' | 'strong' | 'small', TextStyle> = {
  title: { fontFamily: font.display, fontSize: 34, lineHeight: 38, letterSpacing: -0.6 },
  h2: { fontFamily: font.display, fontSize: 22, lineHeight: 28 },
  price: { fontFamily: font.display, fontSize: 24, lineHeight: 30 },
  body: { fontFamily: font.body, fontSize: 16, lineHeight: 24 },
  strong: { fontFamily: font.bold, fontSize: 16, lineHeight: 24 },
  small: { fontFamily: font.body, fontSize: 14, lineHeight: 20 },
};
export function T({ v = 'body', style, children, lines, live }: { v?: keyof typeof type; style?: StyleProp<TextStyle>; children: ReactNode; lines?: number; /** Read aloud when it changes. */ live?: boolean }) {
  const c = useColors();
  return <Text accessibilityLiveRegion={live ? 'polite' : undefined} style={[type[v], { color: v === 'small' ? c.quiet : c.text }, style]} numberOfLines={lines} accessibilityRole={v === 'title' || v === 'h2' ? 'header' : undefined}>{children}</Text>;
}
/** A touch you can feel. Phones without it do nothing. */
export const tick = () => { void Haptics.selectionAsync().catch(() => undefined); };

const tones = { main: ['main', 'onMain'], dark: ['action', 'onAction'], line: ['surface', 'text'], danger: ['urgentSoft', 'urgent'] } as const;
export function Button({ title, icon, mark, onPress, tone = 'dark', busy, disabled, style }: { title: string; icon?: IconName; mark?: ReactNode; onPress: () => void; tone?: keyof typeof tones; busy?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle> }) {
  const scale = useSharedValue(1);
  const still = useReducedMotion();
  const press = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const c = useColors();
  const own = useRef<ViewInstance>(null);
  useKeepClear(own);
  const [bg, fg] = [c[tones[tone][0]], c[tones[tone][1]]];
  return (
    <Animated.View style={[press, style]}>
      <Pressable ref={own} accessibilityRole="button" accessibilityState={{ disabled: disabled || busy, busy }} disabled={disabled || busy} onPress={() => { if (tone === 'main') tick(); onPress(); }} onPressIn={() => { if (!still) scale.value = withTiming(0.97, { duration: 100 }); }} onPressOut={() => { scale.value = withTiming(1, { duration: 140 }); }}
        style={[s.button, { backgroundColor: bg, opacity: disabled ? 0.45 : 1 }, tone === 'line' && { borderWidth: 1, borderColor: c.edge }]}>{busy ? <ActivityIndicator color={fg} /> : <>{mark}{icon ? <Icon name={icon} color={fg} /> : null}<Text style={{ fontFamily: font.bold, fontSize: 16, color: fg, textAlign: 'center', flexShrink: 1 }}>{title}</Text></>}</Pressable>
    </Animated.View>
  );
}
export function Field({ label, style, ...p }: TextInputProps & { label: string }) {
  const c = useColors();
  const own = useRef<ViewInstance>(null);
  useKeepClear(own);
  return <View ref={own} collapsable={false} style={{ gap: space.sm }}><T v="strong">{label}</T><TextInput accessibilityLabel={label} placeholderTextColor={c.quiet} selectionColor={c.accent} style={[s.field, { borderColor: c.edge, color: c.text, backgroundColor: c.surface }, style]} {...p} /></View>;
}
/** A scrolling form. When the keyboard opens, the box being typed in and the button under it move above it: Android does not do that by itself. */
export function Form({ children, view, ...p }: ScrollViewProps & { /** To scroll to a part of the form. */ view?: RefObject<ScrollViewInstance | null> }) {
  const own = useRef<ScrollViewInstance>(null);
  const scroll = view ?? own;
  const top = useRef(0);
  useEffect(() => {
    let wait: ReturnType<typeof setTimeout> | undefined;
    const shown = Keyboard.addListener('keyboardDidShow', ({ endCoordinates }) => {
      clearTimeout(wait);
      // Waits until the page has shrunk to make room for the keyboard.
      wait = setTimeout(() => TextInput.State.currentlyFocusedInput()?.measureInWindow((_x, y, _w, height) => {
        const hidden = y + height + 88 - endCoordinates.screenY;
        if (hidden > 0) scroll.current?.scrollTo({ y: top.current + hidden, animated: true });
      }), 120);
    });
    return () => { clearTimeout(wait); shown.remove(); };
  }, [scroll]);
  return <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}><ScrollView ref={scroll} scrollEventThrottle={32} onScroll={(e) => { top.current = e.nativeEvent.contentOffset.y; }} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" {...p}>{children}</ScrollView></KeyboardAvoidingView>;
}
export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) { const c = useColors(); return <View style={[s.card, { backgroundColor: c.surface, borderColor: c.line }, style]}>{children}</View>; }
/** For things that arrive while you watch, such as an offer or a message. Follows the phone's reduced motion setting.
 * It only slides. An offer that fades in stays invisible when the phone drops the animation, and that has happened. */
export function Arrive({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const still = useReducedMotion();
  const below = useSharedValue(still ? 0 : 14);
  useEffect(() => { below.value = withTiming(0, { duration: 240 }); }, [below]);
  const slide = useAnimatedStyle(() => ({ transform: [{ translateY: below.value }] }));
  return <Animated.View style={[style, slide]}>{children}</Animated.View>;
}
export function Notice({ children, tone = 'error' }: { children: string; tone?: 'error' | 'info' }) {
  const c = useColors();
  return <View accessibilityLiveRegion="polite" style={[s.notice, { backgroundColor: tone === 'error' ? c.urgentSoft : c.infoSoft }]}><Text style={{ fontFamily: font.bold, fontSize: 14, lineHeight: 20, color: tone === 'error' ? c.urgent : c.info }}>{children}</Text></View>;
}
export function ErrorNote({ code }: { code: string | null }) { const { problem } = useSession(); return code ? <Notice>{problem(code)}</Notice> : null; }
/** Grey shapes where the words will be. They breathe slowly, or stay still when the phone asks for less motion. */
function Shapes() {
  const c = useColors();
  const still = useReducedMotion();
  const fade = useSharedValue(1);
  useEffect(() => { if (!still) fade.value = withRepeat(withTiming(0.5, { duration: 800 }), -1, true); }, [still, fade]);
  const style = useAnimatedStyle(() => ({ opacity: fade.value }));
  const bar = (width: `${number}%`, height: number) => <View style={{ width, height, borderRadius: height / 2, backgroundColor: c.line }} />;
  return <Animated.View style={[{ gap: space.md }, style]}>{[0, 1].map((n) => <Card key={n} style={{ flexDirection: 'row', gap: 12 }}><View style={{ width: 46, height: 46, borderRadius: 14, backgroundColor: c.line }} /><View style={{ flex: 1, gap: 10, paddingVertical: 4 }}>{bar('75%', 16)}{bar('50%', 12)}</View></Card>)}</Animated.View>;
}
/** While there is no data yet: shapes like the content, or an error with a retry. `WakingNote` explains a slow server. */
export function Waiting({ error, retry }: { error: string | null; retry: () => Promise<void> }) {
  const { t } = useSession();
  if (error) return <View style={{ gap: space.md }}><ErrorNote code={error} /><Button title={t('retry')} tone="line" onPress={() => void retry()} /></View>;
  return <View accessible accessibilityRole="progressbar" accessibilityLabel={t('loading')}><Shapes /></View>;
}
export function Chip({ label, hint, icon, on, onPress }: { label: string; hint?: string; icon?: IconName; on: boolean; onPress: () => void }) {
  const c = useColors();
  return <Pressable accessibilityRole="button" accessibilityLabel={hint ?? label} accessibilityState={{ selected: on }} onPress={() => { tick(); onPress(); }} style={({ pressed }) => [s.chip, on ? { backgroundColor: c.action, borderColor: c.action } : { backgroundColor: pressed ? c.tint : c.surface, borderColor: c.edge }]}>{icon ? <Icon name={icon} size="sm" color={on ? c.onAction : c.accent} /> : null}<Text style={{ fontFamily: font.bold, fontSize: 15, color: on ? c.onAction : c.text, flexShrink: 1 }}>{label}</Text></Pressable>;
}
/** One to five. Each star says its number to a screen reader. */
export function Stars({ value, label, onChange }: { value: number; label: (n: number) => string; onChange: (n: number) => void }) {
  const c = useColors();
  return <View style={{ flexDirection: 'row', gap: 4 }}>{[1, 2, 3, 4, 5].map((n) => <Pressable key={n} accessibilityRole="button" accessibilityLabel={label(n)} accessibilityState={{ selected: n <= value }} onPress={() => { tick(); onChange(n); }} style={{ width: 52, height: 52, alignItems: 'center', justifyContent: 'center' }}><Icon name={n <= value ? 'starFill' : 'star'} size="xl" color={n <= value ? c.accent : c.quiet} /></Pressable>)}</View>;
}
/** One choice out of two or three, as one control. */
export function Switcher<K extends string>({ value, options, onChange }: { value: K; options: ReadonlyArray<readonly [K, string]>; onChange: (k: K) => void }) {
  const c = useColors();
  return <View style={[s.switcher, { backgroundColor: c.surface, borderColor: c.line }]}>{options.map(([k, label]) => { const on = k === value; return <Pressable key={k} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => { tick(); onChange(k); }} style={[s.choice, on && { backgroundColor: c.action }]}><Text style={{ fontFamily: font.bold, fontSize: 15, color: on ? c.onAction : c.text, textAlign: 'center' }}>{label}</Text></Pressable>; })}</View>;
}

const LEVEL: Record<PersonView['trustLevel'], MessageKey> = { new: 'levelNew', trusted: 'levelTrusted', pro: 'levelPro', master: 'levelMaster' };
export const levelKey = (l: PersonView['trustLevel']) => LEVEL[l];
/** A person's photo, or the first letter of their name. The name beside it is what a screen reader says. */
export function Face({ id, name, photo, size = 46 }: { id: string; name: string; photo?: string | null; size?: number }) {
  const c = useColors();
  const round = { width: size, height: size, borderRadius: size / 2 };
  return photo ? <Image source={faceSource(id, photo)} accessible={false} style={[round, { backgroundColor: c.line }]} />
    : <View style={[s.avatar, round, { backgroundColor: c.action }]}><Text style={{ fontFamily: font.display, fontSize: size * 0.4, color: c.onAction }}>{name.slice(0, 1)}</Text></View>;
}
/** The way to a person, at the top of forms and chats, where the floating button steps aside. */
export function SupportMark() {
  const c = useColors();
  const router = useRouter();
  const { t } = useSession();
  return <Pressable accessibilityRole="button" accessibilityLabel={t('contactSupport')} hitSlop={6} onPress={() => router.push('/contact')} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}><Icon name="help" color={c.barQuiet} /></Pressable>;
}
export const Heading = ({ children }: { children: string }) => <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space.sm }}><T v="title" style={{ flex: 1 }}>{children}</T></View>;
/** One line of a list that opens a screen. */
export function Row({ icon, label, hint, onPress }: { icon: IconName; label: string; hint?: string; onPress: () => void }) {
  const c = useColors();
  return <Pressable accessibilityRole="button" accessibilityLabel={hint ? `${label}. ${hint}` : label} onPress={onPress} style={({ pressed }) => [s.line, { borderBottomColor: c.line }, pressed && { backgroundColor: c.tint }]}><Icon name={icon} color={c.accent} /><View style={{ flex: 1 }}><T v="strong">{label}</T>{hint ? <T v="small">{hint}</T> : null}</View><Icon name="caret" size="sm" color={c.quiet} /></Pressable>;
}
/** Paid for, and it says so. Gold is used for nothing else, so nobody takes it for the ID check or a level. */
export function GoldBadge() {
  const { t } = useSession();
  const c = useColors();
  return <View style={{ flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 4, borderRadius: 999, backgroundColor: c.gold, paddingHorizontal: 8, paddingVertical: 2 }}><Icon name="gem" size="sm" color={c.onGold} /><T v="small" style={{ color: c.onGold, fontWeight: '700' }}>{t('goldMember')}</T></View>;
}
export function Person({ p, onPress }: { p: PersonView; onPress?: () => void }) {
  const { t } = useSession();
  const c = useColors();
  const facts = [p.ratingCount ? t('rating', { avg: p.ratingAvg, n: p.ratingCount }) : t('newHere'), p.trustLevel === 'new' ? '' : t(LEVEL[p.trustLevel]), p.idVerified ? t('idChecked') : ''].filter(Boolean).join('. ');
  return (
  <Pressable disabled={!onPress} onPress={onPress} accessibilityRole={onPress ? 'button' : undefined} accessibilityLabel={`${p.name}. ${facts}${onPress ? `. ${t('seeProfile')}` : ''}`} style={[s.row, { minHeight: 48 }]}><Face id={p.id} name={p.name} photo={p.photo} />
    <View style={{ flex: 1 }}><T v="strong" lines={1}>{p.name}</T><T v="small">{facts}</T>{p.gold ? <GoldBadge /> : null}</View>{p.idVerified ? <Icon name="shieldFill" color={c.accent} /> : null}</Pressable>
  );
}
export const STATUS: Record<JobStatus, MessageKey> = { open: 'statusOpen', matched: 'statusMatched', completed: 'statusCompleted', cancelled: 'statusCancelled', expired: 'statusExpired', disputed: 'statusDisputed' };
export const URGENCY: Record<JobView['urgency'], MessageKey> = { now: 'neededNow', today: 'neededToday', flexible: 'flexible' };
export function JobCard({ job, onPress }: { job: JobView; onPress: () => void }) {
  const { t } = useSession();
  const c = useColors();
  return (
  <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [s.card, { flexDirection: 'row', gap: 12, borderColor: c.line, backgroundColor: pressed ? c.tint : c.surface }]}>
    <IconTile name={getCategory(job.category).id} />
    <View style={{ flex: 1, gap: 2 }}><T v="strong" style={{ fontSize: 18 }} lines={2}>{job.title}</T><T v="price">{formatRwf(job.agreedPrice ?? job.suggestedPrice)}</T>
    <T v="small">{job.area}{job.distanceKm === null ? '' : `, ${t('kmAway', { km: job.distanceKm })}`}. {t(job.role === 'viewer' ? URGENCY[job.urgency] : STATUS[job.status])}{job.offerCount && job.role === 'client' && job.status === 'open' ? `. ${t('offerCount', { n: job.offerCount })}` : ''}</T></View>
  </Pressable>
  );
}
/** The number is "multiline" on purpose: with one centred line, Android keeps the swipe and the page will not scroll. */
export function PriceStepper({ value, onChange, label }: { value: number; onChange: (n: number) => void; label: string }) {
  const c = useColors();
  const step = (by: number) => { tick(); onChange(Math.min(2_000_000, Math.max(1000, Math.round((value + by) / 500) * 500))); };
  const round = (sign: IconName, by: number) => <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${by}`} onPress={() => step(by)} style={({ pressed }) => [s.round, { borderColor: c.edge, backgroundColor: pressed ? c.tint : c.surface }]}><Icon name={sign} /></Pressable>;
  return (
    <View style={[s.stepper, { backgroundColor: c.background, borderColor: c.line }]}>{round('minus', -500)}
      <View style={{ flex: 1, alignItems: 'center' }}><T v="small">RWF</T><TextInput accessibilityLabel={label} multiline numberOfLines={1} submitBehavior="blurAndSubmit" keyboardType="number-pad" value={value ? String(value) : ''} onChangeText={(v) => onChange(Math.min(2_000_000, Number(v.replace(/\D/g, ''))))} style={{ fontFamily: font.display, fontSize: 38, color: c.text, textAlign: 'center', padding: 0, minWidth: 140 }} /></View>
      {round('plus', 500)}</View>
  );
}
export function PhotoStrip({ jobId, photos }: { jobId: string; photos: string[] }) {
  const c = useColors();
  const { t } = useSession();
  return photos.length ? <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12 }}>{photos.map((id, i) => <Image key={id} source={photoSource(jobId, id)} accessibilityLabel={`${t('photos')} ${i + 1}`} style={{ width: 200, height: 150, borderRadius: radius.md, backgroundColor: c.line }} />)}</ScrollView> : null;
}
const pim = { calm: require('../../assets/pim-calm.png') as number, happy: require('../../assets/pim-happy.png') as number };
/** A large button for one service. */
export function ServiceTile({ label, icon, onPress }: { label: string; icon: IconName; onPress: () => void }) {
  const c = useColors();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => { tick(); onPress(); }} style={({ pressed }) => [s.tile, { borderColor: c.line, backgroundColor: pressed ? c.tint : c.surface }]}><IconTile name={icon} /><T v="strong">{label}</T></Pressable>;
}
/** Where the job is, from its real state. Read aloud as one sentence. */
export function Progress({ job }: { job: JobView }) {
  const { t } = useSession();
  const c = useColors();
  const at = jobStep(job);
  if (at === null) return null;
  const names = (['stepAsked', 'stepChoose', 'stepWork', 'stepDone'] as const).map((k) => t(k));
  return (
    <View accessible accessibilityLabel={t('stepOf', { n: at + 1, name: names[at]! })} style={{ flexDirection: 'row' }}>
      {names.map((name, i) => { const past = i < at || at === 3; const now = i === at; return (
        <View key={name} style={{ flex: 1, alignItems: 'center', gap: 6 }}>
          {i ? <View style={{ position: 'absolute', top: 12, left: '-50%', right: '50%', marginHorizontal: 13, height: 2, backgroundColor: i <= at ? c.accent : c.line }} /> : null}
          <View style={[s.dot, { borderColor: past || now ? c.accent : c.edge, backgroundColor: past ? c.accent : c.background }]}>{past ? <Icon name="check" size="sm" color={c.background} /> : now ? <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: c.accent }} /> : null}</View>
          <T v="small" style={{ textAlign: 'center', fontSize: 13, lineHeight: 17, ...(now ? { fontFamily: font.bold, color: c.text } : {}) }}>{name}</T>
        </View>); })}
    </View>
  );
}
/** Pim appears only while waiting, on finishing, and on empty screens. */
export const Pim = ({ mood = 'calm' }: { mood?: 'calm' | 'happy' }) => <Image source={pim[mood]} accessible={false} style={{ width: 96, height: 112, alignSelf: 'center' }} />;
/** Pim hops in once when a job is finished. */
export function Cheer() {
  const still = useReducedMotion();
  const y = useSharedValue(still ? 1 : 0);
  useEffect(() => { if (!still) y.value = withSpring(1, { damping: 9, stiffness: 140 }); }, [still, y]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - y.value) * 48 }, { scale: 0.7 + 0.3 * y.value }] }));
  return <Animated.View style={style}><Pim mood="happy" /></Animated.View>;
}
export const Empty = ({ title, children }: { title: string; children: string }) => <View style={{ gap: space.sm, paddingVertical: space.lg, alignItems: 'center' }}><Pim /><T v="h2" style={{ textAlign: 'center' }}>{title}</T><T v="small" style={{ textAlign: 'center' }}>{children}</T></View>;
const s = StyleSheet.create({
  button: { minHeight: 52, flexDirection: 'row', gap: 10, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.lg },
  field: { minHeight: 52, borderWidth: 1, borderRadius: radius.sm + 2, paddingHorizontal: space.md, paddingVertical: 12, fontFamily: font.body, fontSize: 17 },
  card: { borderRadius: radius.md, borderWidth: 1, padding: space.md, gap: space.sm },
  notice: { borderRadius: radius.sm + 2, padding: space.md },
  chip: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: radius.pill, borderWidth: 1, paddingHorizontal: space.md },
  round: { width: 56, height: 56, borderRadius: 28, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: radius.md, borderWidth: 1, padding: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  line: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.md, paddingVertical: 10, borderBottomWidth: 1 },
  avatar: { alignItems: 'center', justifyContent: 'center' },
  switcher: { flexDirection: 'row', borderRadius: radius.pill, borderWidth: 1, padding: 4, gap: 4 },
  choice: { flex: 1, minHeight: 44, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10, paddingVertical: 6 },
  tile: { flexGrow: 1, flexBasis: '46%', minHeight: 116, borderRadius: radius.md, borderWidth: 1, padding: 14, gap: 10, justifyContent: 'space-between' },
  dot: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
});
