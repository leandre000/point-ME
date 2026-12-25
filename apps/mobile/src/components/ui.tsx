import { colors, formatRwf, radius, space, type JobView, type PersonView } from '@pointme/shared';
import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View, type StyleProp, type TextInputProps, type TextStyle, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

export const font = { display: 'BricolageGrotesque_700Bold', body: 'Figtree_400Regular', bold: 'Figtree_600SemiBold' };
const type: Record<'title' | 'h2' | 'price' | 'body' | 'strong' | 'small', TextStyle> = {
  title: { fontFamily: font.display, fontSize: 34, lineHeight: 38, color: colors.ink, letterSpacing: -0.6 },
  h2: { fontFamily: font.display, fontSize: 22, lineHeight: 28, color: colors.ink },
  price: { fontFamily: font.display, fontSize: 24, lineHeight: 30, color: colors.pine },
  body: { fontFamily: font.body, fontSize: 16, lineHeight: 24, color: colors.ink },
  strong: { fontFamily: font.bold, fontSize: 16, lineHeight: 24, color: colors.ink },
  small: { fontFamily: font.body, fontSize: 14, lineHeight: 20, color: colors.slate },
};
export const T = ({ v = 'body', style, children, lines }: { v?: keyof typeof type; style?: StyleProp<TextStyle>; children: ReactNode; lines?: number }) => <Text style={[type[v], style]} numberOfLines={lines} accessibilityRole={v === 'title' || v === 'h2' ? 'header' : undefined}>{children}</Text>;

const tones = { main: [colors.hivis, colors.pineDeep], dark: [colors.pine, colors.white], line: [colors.white, colors.ink], danger: [colors.signalSoft, colors.signalInk] } as const;
export function Button({ title, onPress, tone = 'dark', busy, disabled, style }: { title: string; onPress: () => void; tone?: keyof typeof tones; busy?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle> }) {
  const scale = useSharedValue(1);
  const press = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const [bg, fg] = tones[tone];
  return (
    <Animated.View style={[press, style]}>
      <Pressable accessibilityRole="button" accessibilityState={{ disabled: disabled || busy, busy }} disabled={disabled || busy} onPress={onPress} onPressIn={() => { scale.value = withSpring(0.96); }} onPressOut={() => { scale.value = withSpring(1); }}
        style={[s.button, { backgroundColor: bg, opacity: disabled ? 0.45 : 1 }, tone === 'line' && s.outline]}>{busy ? <ActivityIndicator color={fg} /> : <Text style={{ fontFamily: font.bold, fontSize: 16, color: fg }}>{title}</Text>}</Pressable>
    </Animated.View>
  );
}
export const Field = ({ label, style, ...p }: TextInputProps & { label: string }) => <View style={{ gap: space.sm }}><T v="strong">{label}</T><TextInput accessibilityLabel={label} placeholderTextColor={colors.slate} style={[s.field, style]} {...p} /></View>;
export const Card = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) => <View style={[s.card, style]}>{children}</View>;
export const Notice = ({ children, tone = 'error' }: { children: string; tone?: 'error' | 'info' }) => <View accessibilityLiveRegion="polite" style={[s.notice, { backgroundColor: tone === 'error' ? colors.signalSoft : colors.sky }]}><Text style={{ fontFamily: font.bold, fontSize: 14, lineHeight: 20, color: tone === 'error' ? colors.signalInk : colors.skyInk }}>{children}</Text></View>;
export const Chip = ({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) => <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} onPress={onPress} style={[s.chip, on && { backgroundColor: colors.pine, borderColor: colors.pine }]}><Text style={{ fontFamily: font.bold, fontSize: 15, color: on ? colors.white : colors.ink }}>{label}</Text></Pressable>;

export const Person = ({ p }: { p: PersonView }) => (
  <View style={s.row}><View style={s.avatar}><Text style={{ fontFamily: font.display, fontSize: 18, color: colors.hivis }}>{p.name.slice(0, 1)}</Text></View>
    <View style={{ flex: 1 }}><T v="strong" lines={1}>{p.name}</T><T v="small">{p.ratingCount ? `${p.ratingAvg} from ${p.ratingCount} reviews, ${p.jobsCompleted} jobs` : 'New on PointMe'}{p.trustLevel === 'new' ? '' : `. ${p.trustLevel[0]!.toUpperCase()}${p.trustLevel.slice(1)}`}{p.idVerified ? '. ID checked' : ''}</T></View></View>
);
const label: Record<JobView['status'], string> = { open: 'Open', matched: 'In progress', completed: 'Done', cancelled: 'Cancelled', expired: 'Expired', disputed: 'Under review' };
export const JobCard = ({ job, onPress }: { job: JobView; onPress: () => void }) => (
  <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [s.card, pressed && { backgroundColor: colors.mist }]}>
    <View style={[s.row, { justifyContent: 'space-between', alignItems: 'flex-start' }]}><T v="h2" style={{ flex: 1 }} lines={2}>{job.title}</T><T v="price">{formatRwf(job.agreedPrice ?? job.suggestedPrice)}</T></View>
    <T v="small">{job.area}{job.distanceKm === null ? '' : `, ${job.distanceKm} km away`}. {job.role === 'viewer' ? (job.urgency === 'now' ? 'Needed now' : job.urgency === 'today' ? 'Needed today' : 'Flexible') : label[job.status]}{job.offerCount && job.role === 'client' ? `, ${job.offerCount} offers` : ''}</T>
  </Pressable>
);
const s = StyleSheet.create({
  button: { minHeight: 52, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.lg },
  outline: { borderWidth: 1, borderColor: colors.line },
  field: { minHeight: 52, borderWidth: 1, borderColor: '#8B9A93', borderRadius: radius.sm + 2, paddingHorizontal: space.md, paddingVertical: 12, fontFamily: font.body, fontSize: 17, color: colors.ink, backgroundColor: colors.white },
  card: { backgroundColor: colors.white, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, padding: space.md, gap: space.sm },
  notice: { borderRadius: radius.sm + 2, padding: space.md },
  chip: { minHeight: 44, justifyContent: 'center', borderRadius: radius.pill, borderWidth: 1, borderColor: colors.line, paddingHorizontal: space.md, backgroundColor: colors.white },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 46, height: 46, borderRadius: 23, backgroundColor: colors.pine, alignItems: 'center', justifyContent: 'center' },
});
