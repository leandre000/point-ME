import { MODES, radius, space, THEMES, themes, type MessageKey, type Mode, type ThemeName } from '@pointme/shared';
import { Pressable, View } from 'react-native';
import { useLook } from '@/lib/look';
import { useSession } from '@/lib/session';
import { Icon } from './icon';
import { Card, Chip, T, tick } from './ui';

const MODE: Record<Mode, MessageKey> = { system: 'modeSystem', light: 'modeLight', dark: 'modeDark' };
const THEME: Record<ThemeName, MessageKey> = { pine: 'themePine', lake: 'themeLake', clay: 'themeClay' };

const bar = (width: `${number}%`, color: string, height = 6) => <View style={{ width, height, borderRadius: height / 2, backgroundColor: color }} />;
/** A small drawing of a screen in the colours it would have. */
function Preview({ name }: { name: ThemeName }) {
  const { shade } = useLook();
  const p = themes[name][shade];
  return (
    <View style={{ height: 84, borderRadius: radius.sm, padding: 8, gap: 6, backgroundColor: p.background, borderWidth: 1, borderColor: p.line, justifyContent: 'space-between' }}>
      <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center', backgroundColor: p.surface, borderRadius: 6, padding: 6 }}><View style={{ width: 16, height: 16, borderRadius: 5, backgroundColor: p.accent }} /><View style={{ flex: 1, gap: 4 }}>{bar('80%', p.text)}{bar('55%', p.quiet, 4)}</View></View>
      {bar('100%', p.main, 14)}{bar('60%', p.action, 10)}
    </View>
  );
}
export function Appearance() {
  const { c, theme, mode, setLook } = useLook();
  const { t } = useSession();
  return (
    <Card style={{ gap: 12 }}><T v="h2">{t('appearance')}</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>{MODES.map((m) => <Chip key={m} label={t(MODE[m])} on={mode === m} onPress={() => setLook(theme, m)} />)}</View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>{THEMES.map((n) => { const on = theme === n; return (
        <Pressable key={n} accessibilityRole="button" accessibilityLabel={t(THEME[n])} accessibilityState={{ selected: on }} onPress={() => { tick(); setLook(n, mode); }} style={{ flexGrow: 1, flexBasis: 88, gap: space.sm, padding: 6, borderRadius: radius.md, borderWidth: 2, borderColor: on ? c.accent : c.line }}>
          <Preview name={n} /><View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 }}>{on ? <Icon name="checkCircle" size="sm" color={c.accent} /> : null}<T v="strong">{t(THEME[n])}</T></View>
        </Pressable>); })}</View>
      <T v="small">{t('appearanceHint')}</T>
    </Card>
  );
}
