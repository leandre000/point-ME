import { CATEGORIES, monthText, space, type EndorsementView, type ExperienceView, type Locale } from '@pointme/shared';
import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { Icon } from '@/components/icon';
import { Button, Card, ErrorNote, Field, Notice, T } from '@/components/ui';
import { api } from '@/lib/api';
import { useAction } from '@/lib/hooks';
import { useColors } from '@/lib/look';
import { useSession } from '@/lib/session';

/** A service id or the worker's own words. */
export const skillName = (s: string, locale: Locale) => CATEGORIES.find((c) => c.id === s)?.label[locale] ?? s;

export function Part({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return <Card style={{ gap: 12 }}><View><T v="h2">{title}</T>{note ? <T v="small">{note}</T> : null}</View>{children}</Card>;
}
export function Tags({ list }: { list: string[] }) {
  const c = useColors();
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>{list.map((x) => <View key={x} style={{ borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6, backgroundColor: c.tint }}><T v="small" style={{ color: c.text }}>{x}</T></View>)}</View>;
}
export function Proof({ ok, text }: { ok: boolean; text: string }) {
  const c = useColors();
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>{ok ? <Icon name="check" size="sm" color={c.accent} /> : null}<T v="small" style={ok ? { color: c.accent } : undefined}>{text}</T></View>;
}
export function Work({ e }: { e: ExperienceView }) {
  const { t, locale } = useSession();
  return <View><T v="strong">{e.title}</T><T v="small">{e.employer || t('pfSelf')}. {monthText(locale, e.from)} – {e.to ? monthText(locale, e.to) : t('pfToday')}</T>{e.description ? <T>{e.description}</T> : null}</View>;
}
export function Endorsement({ e }: { e: EndorsementView }) {
  const { t, locale } = useSession();
  return <View style={{ gap: 2 }}><T>“{e.note}”</T><T v="strong">{e.name}. {t(e.relation === 'boss' ? 'pfBoss' : 'pfClient')}</T><T v="small">{e.skills.map((s) => skillName(s, locale)).join(', ')}</T><Proof ok={e.hired} text={t(e.hired ? 'pfHired' : 'pfNotChecked')} /></View>;
}
/** A line of text that acts as a small button, with room for a thumb. */
export function Link({ text, label, onPress, disabled }: { text: string; label?: string; onPress: () => void; disabled?: boolean }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label ?? text} disabled={disabled} onPress={onPress} style={{ minHeight: 44, justifyContent: 'center' }}><T v="small" style={{ textDecorationLine: 'underline' }}>{text}</T></Pressable>;
}
export function Report({ id }: { id: string }) {
  const { t } = useSession();
  const { busy, error, run } = useAction();
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);
  const [details, setDetails] = useState('');
  if (sent) return <Notice tone="info">{t('pfReported')}</Notice>;
  if (!open) return <Link text={t('pfReport')} onPress={() => setOpen(true)} />;
  return <View style={{ gap: space.sm }}><Field label={t('pfReportWhy')} value={details} onChangeText={setDetails} maxLength={500} multiline /><ErrorNote code={error} />
    <Button title={t('send')} tone="line" busy={busy} disabled={details.trim().length < 5} onPress={() => void run(async () => { await api('POST', `/endorsements/${id}/report`, { details }); setSent(true); })} /></View>;
}
