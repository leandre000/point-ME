import { colors, formatRwf, getCategory, radius, space, type IconName, type JobStatus, type JobView, type MessageKey, type PersonView } from '@pointme/shared';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Image, Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type ScrollViewInstance, type ScrollViewProps, type StyleProp, type TextInputProps, type TextStyle, type ViewStyle } from 'react-native';
import Animated, { FadeInDown, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { faceSource, photoSource } from '@/lib/api';
import { useSession } from '@/lib/session';
import { Icon } from './icon';

export const font = { display: 'BricolageGrotesque_700Bold', body: 'Figtree_400Regular', bold: 'Figtree_600SemiBold' };
const type: Record<'title' | 'h2' | 'price' | 'body' | 'strong' | 'small', TextStyle> = {
  title: { fontFamily: font.display, fontSize: 34, lineHeight: 38, color: colors.ink, letterSpacing: -0.6 },
  h2: { fontFamily: font.display, fontSize: 22, lineHeight: 28, color: colors.ink },
  price: { fontFamily: font.display, fontSize: 24, lineHeight: 30, color: colors.pine },
  body: { fontFamily: font.body, fontSize: 16, lineHeight: 24, color: colors.ink },
  strong: { fontFamily: font.bold, fontSize: 16, lineHeight: 24, color: colors.ink },
  small: { fontFamily: font.body, fontSize: 14, lineHeight: 20, color: colors.slate },
};
export const T = ({ v = 'body', style, children, lines, live }: { v?: keyof typeof type; style?: StyleProp<TextStyle>; children: ReactNode; lines?: number; /** Read aloud when it changes. */ live?: boolean }) => <Text accessibilityLiveRegion={live ? 'polite' : undefined} style={[type[v], style]} numberOfLines={lines} accessibilityRole={v === 'title' || v === 'h2' ? 'header' : undefined}>{children}</Text>;

const tones = { main: [colors.hivis, colors.pineDeep], dark: [colors.pine, colors.white], line: [colors.white, colors.ink], danger: [colors.signalSoft, colors.signalInk] } as const;
export function Button({ title, icon, mark, onPress, tone = 'dark', busy, disabled, style }: { title: string; icon?: IconName; mark?: ReactNode; onPress: () => void; tone?: keyof typeof tones; busy?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle> }) {
  const scale = useSharedValue(1);
  const still = useReducedMotion();
  const press = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const [bg, fg] = tones[tone];
  return (
    <Animated.View style={[press, style]}>
      <Pressable accessibilityRole="button" accessibilityState={{ disabled: disabled || busy, busy }} disabled={disabled || busy} onPress={onPress} onPressIn={() => { if (!still) scale.value = withTiming(0.97, { duration: 100 }); }} onPressOut={() => { scale.value = withTiming(1, { duration: 140 }); }}
        style={[s.button, { backgroundColor: bg, opacity: disabled ? 0.45 : 1 }, tone === 'line' && s.outline]}>{busy ? <ActivityIndicator color={fg} /> : <>{mark}{icon ? <Icon name={icon} color={fg} /> : null}<Text style={{ fontFamily: font.bold, fontSize: 16, color: fg, textAlign: 'center', flexShrink: 1 }}>{title}</Text></>}</Pressable>
    </Animated.View>
  );
}
export const Field = ({ label, style, ...p }: TextInputProps & { label: string }) => <View style={{ gap: space.sm }}><T v="strong">{label}</T><TextInput accessibilityLabel={label} placeholderTextColor={colors.slate} style={[s.field, style]} {...p} /></View>;
/** A scrolling form. When the keyboard opens, the box being typed in and the button under it move above it: Android does not do that by itself. */
export function Form({ children, ...p }: ScrollViewProps) {
  const scroll = useRef<ScrollViewInstance>(null);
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
  }, []);
  return <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}><ScrollView ref={scroll} scrollEventThrottle={32} onScroll={(e) => { top.current = e.nativeEvent.contentOffset.y; }} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" {...p}>{children}</ScrollView></KeyboardAvoidingView>;
}
export const Card = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) => <View style={[s.card, style]}>{children}</View>;
/** For things that arrive while you watch, such as an offer or a message. Follows the phone's reduced motion setting. */
export const Arrive = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) => <Animated.View entering={FadeInDown.duration(240)} style={style}>{children}</Animated.View>;
export const Notice = ({ children, tone = 'error' }: { children: string; tone?: 'error' | 'info' }) => <View accessibilityLiveRegion="polite" style={[s.notice, { backgroundColor: tone === 'error' ? colors.signalSoft : colors.sky }]}><Text style={{ fontFamily: font.bold, fontSize: 14, lineHeight: 20, color: tone === 'error' ? colors.signalInk : colors.skyInk }}>{children}</Text></View>;
export function ErrorNote({ code }: { code: string | null }) { const { problem } = useSession(); return code ? <Notice>{problem(code)}</Notice> : null; }
/** While there is no data yet: a spinner, then an explanation if the server is slow, or an error with a retry. */
export function Waiting({ error, retry }: { error: string | null; retry: () => Promise<void> }) {
  const { t } = useSession();
  const [slow, setSlow] = useState(false);
  useEffect(() => { const id = setTimeout(() => setSlow(true), 4000); return () => clearTimeout(id); }, []);
  if (error) return <View style={{ gap: space.md }}><ErrorNote code={error} /><Button title={t('retry')} tone="line" onPress={() => void retry()} /></View>;
  return <View style={{ gap: space.md, paddingVertical: space.lg }}><ActivityIndicator size="large" color={colors.pine} accessibilityLabel={t('loading')} />{slow && <Notice tone="info">{t('waking')}</Notice>}</View>;
}
export const Chip = ({ label, hint, icon, on, onPress }: { label: string; hint?: string; icon?: IconName; on: boolean; onPress: () => void }) => <Pressable accessibilityRole="button" accessibilityLabel={hint ?? label} accessibilityState={{ selected: on }} onPress={onPress} style={[s.chip, on && { backgroundColor: colors.pine, borderColor: colors.pine }]}>{icon ? <Icon name={icon} size={20} color={on ? colors.white : colors.moss} /> : null}<Text style={{ fontFamily: font.bold, fontSize: 15, color: on ? colors.white : colors.ink }}>{label}</Text></Pressable>;

const LEVEL: Record<PersonView['trustLevel'], MessageKey> = { new: 'levelNew', trusted: 'levelTrusted', pro: 'levelPro', master: 'levelMaster' };
export const levelKey = (l: PersonView['trustLevel']) => LEVEL[l];
/** A person's photo, or the first letter of their name. The name beside it is what a screen reader says. */
export function Face({ id, name, photo, size = 46 }: { id: string; name: string; photo?: string | null; size?: number }) {
  const round = { width: size, height: size, borderRadius: size / 2 };
  return photo ? <Image source={faceSource(id, photo)} accessible={false} style={[round, { backgroundColor: colors.line }]} />
    : <View style={[s.avatar, round]}><Text style={{ fontFamily: font.display, fontSize: size * 0.4, color: colors.hivis }}>{name.slice(0, 1)}</Text></View>;
}
/** One line of a list that opens a screen. */
export const Row = ({ icon, label, hint, onPress }: { icon: IconName; label: string; hint?: string; onPress: () => void }) => <Pressable accessibilityRole="button" accessibilityLabel={hint ? `${label}. ${hint}` : label} onPress={onPress} style={({ pressed }) => [s.line, pressed && { backgroundColor: colors.mist }]}><Icon name={icon} color={colors.moss} /><View style={{ flex: 1 }}><T v="strong">{label}</T>{hint ? <T v="small">{hint}</T> : null}</View><Icon name="caret" size={18} color={colors.slate} /></Pressable>;
export function Person({ p, onPress }: { p: PersonView; onPress?: () => void }) {
  const { t } = useSession();
  const facts = [p.ratingCount ? t('rating', { avg: p.ratingAvg, n: p.ratingCount }) : t('newHere'), p.trustLevel === 'new' ? '' : t(LEVEL[p.trustLevel]), p.idVerified ? t('idChecked') : ''].filter(Boolean).join('. ');
  return (
  <Pressable disabled={!onPress} onPress={onPress} accessibilityRole={onPress ? 'button' : undefined} accessibilityLabel={`${p.name}. ${facts}${onPress ? `. ${t('seeProfile')}` : ''}`} style={[s.row, { minHeight: 48 }]}><Face id={p.id} name={p.name} photo={p.photo} />
    <View style={{ flex: 1 }}><T v="strong" lines={1}>{p.name}</T><T v="small">{facts}</T></View>{p.idVerified ? <Icon name="shieldFill" color={colors.moss} /> : null}</Pressable>
  );
}
export const STATUS: Record<JobStatus, MessageKey> = { open: 'statusOpen', matched: 'statusMatched', completed: 'statusCompleted', cancelled: 'statusCancelled', expired: 'statusExpired', disputed: 'statusDisputed' };
export const URGENCY: Record<JobView['urgency'], MessageKey> = { now: 'neededNow', today: 'neededToday', flexible: 'flexible' };
export function JobCard({ job, onPress }: { job: JobView; onPress: () => void }) {
  const { t } = useSession();
  return (
  <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [s.card, pressed && { backgroundColor: colors.mist }]}>
    <View style={[s.row, { justifyContent: 'space-between', alignItems: 'flex-start' }]}><Icon name={getCategory(job.category).id} size={28} color={colors.moss} /><T v="h2" style={{ flex: 1 }} lines={2}>{job.title}</T><T v="price">{formatRwf(job.agreedPrice ?? job.suggestedPrice)}</T></View>
    <T v="small">{job.area}{job.distanceKm === null ? '' : `, ${t('kmAway', { km: job.distanceKm })}`}. {t(job.role === 'viewer' ? URGENCY[job.urgency] : STATUS[job.status])}{job.offerCount && job.role === 'client' && job.status === 'open' ? `. ${t('offerCount', { n: job.offerCount })}` : ''}</T>
  </Pressable>
  );
}
/** The number is "multiline" on purpose: with one centred line, Android keeps the swipe and the page will not scroll. */
export function PriceStepper({ value, onChange, label }: { value: number; onChange: (n: number) => void; label: string }) {
  const step = (by: number) => onChange(Math.min(2_000_000, Math.max(1000, Math.round((value + by) / 500) * 500)));
  const round = (sign: IconName, by: number) => <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${by}`} onPress={() => step(by)} style={({ pressed }) => [s.round, pressed && { backgroundColor: colors.mist }]}><Icon name={sign} /></Pressable>;
  return (
    <View style={s.stepper}>{round('minus', -500)}
      <View style={{ flex: 1, alignItems: 'center' }}><T v="small">RWF</T><TextInput accessibilityLabel={label} multiline numberOfLines={1} submitBehavior="blurAndSubmit" keyboardType="number-pad" value={value ? String(value) : ''} onChangeText={(v) => onChange(Math.min(2_000_000, Number(v.replace(/\D/g, ''))))} style={{ fontFamily: font.display, fontSize: 38, color: colors.ink, textAlign: 'center', padding: 0, minWidth: 140 }} /></View>
      {round('plus', 500)}</View>
  );
}
export function PhotoStrip({ jobId, photos }: { jobId: string; photos: string[] }) {
  const { t } = useSession();
  return photos.length ? <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12 }}>{photos.map((id, i) => <Image key={id} source={photoSource(jobId, id)} accessibilityLabel={`${t('photos')} ${i + 1}`} style={{ width: 200, height: 150, borderRadius: radius.md, backgroundColor: colors.line }} />)}</ScrollView> : null;
}
const pim = { calm: require('../../assets/pim-calm.png') as number, happy: require('../../assets/pim-happy.png') as number };
/** Pim appears only while waiting, on finishing, and on empty screens. */
export const Pim = ({ mood = 'calm' }: { mood?: 'calm' | 'happy' }) => <Image source={pim[mood]} accessible={false} style={{ width: 96, height: 112, alignSelf: 'center' }} />;
export const Empty = ({ title, children }: { title: string; children: string }) => <View style={{ gap: space.sm, paddingVertical: space.lg, alignItems: 'center' }}><Pim /><T v="h2" style={{ textAlign: 'center' }}>{title}</T><T v="small" style={{ textAlign: 'center' }}>{children}</T></View>;
const s = StyleSheet.create({
  button: { minHeight: 52, flexDirection: 'row', gap: 10, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.lg },
  outline: { borderWidth: 1, borderColor: colors.line },
  field: { minHeight: 52, borderWidth: 1, borderColor: '#8B9A93', borderRadius: radius.sm + 2, paddingHorizontal: space.md, paddingVertical: 12, fontFamily: font.body, fontSize: 17, color: colors.ink, backgroundColor: colors.white },
  card: { backgroundColor: colors.white, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, padding: space.md, gap: space.sm },
  notice: { borderRadius: radius.sm + 2, padding: space.md },
  chip: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: radius.pill, borderWidth: 1, borderColor: '#8B9A93', paddingHorizontal: space.md, backgroundColor: colors.white },
  round: { width: 56, height: 56, borderRadius: 28, borderWidth: 1, borderColor: '#8B9A93', backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.mist, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, padding: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  line: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.md, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.line },
  avatar: { backgroundColor: colors.pine, alignItems: 'center', justifyContent: 'center' },
});
