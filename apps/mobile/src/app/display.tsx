import { space, THEMES, themes, type MessageKey, type ThemeName } from '@pointme/shared';
import { Pressable, ScrollView, View } from 'react-native';
import { Card, T, tick } from '@/components/ui';
import { useLook } from '@/lib/look';
import { useSession } from '@/lib/session';

export const THEME_NAME: Record<ThemeName, MessageKey> = { white: 'themeWhite', green: 'themeGreen', dark: 'themeDark' };
/** One choice, saved at once. Each line shows the bar, the page and the main button of its theme. */
export default function Display() {
  const { c, theme, setLook } = useLook();
  const { t } = useSession();
  return (
    <ScrollView contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: 60 }}><T v="title">{t('display')}</T>
      <Card style={{ gap: 0 }}><T v="h2">{t('theme')}</T><T v="small">{t('themeHint')}</T>
        <View accessibilityRole="radiogroup" accessibilityLabel={t('theme')}>{THEMES.map((n, i) => { const on = theme === n; const p = themes[n]; const name = `${t(THEME_NAME[n])}${n === 'white' ? ` (${t('themeDefault')})` : ''}`; return (
          <Pressable key={n} accessibilityRole="radio" accessibilityLabel={name} accessibilityState={{ checked: on }} onPress={() => { tick(); setLook(n); }} style={{ minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: space.md, borderTopWidth: i ? 1 : 0, borderTopColor: c.line }}>
            <View style={{ width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: on ? c.accent : c.edge, alignItems: 'center', justifyContent: 'center' }}>{on ? <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: c.accent }} /> : null}</View>
            <T v="strong" style={{ flex: 1 }}>{name}</T>
            <View style={{ width: 60, height: 42, borderRadius: 8, borderWidth: 1, borderColor: c.edge, overflow: 'hidden', backgroundColor: p.background }}><View style={{ height: 14, backgroundColor: p.bar, borderBottomWidth: 1, borderBottomColor: p.line }} /><View style={{ margin: 7, width: 28, height: 10, borderRadius: 5, backgroundColor: p.main }} /></View>
          </Pressable>); })}</View>
      </Card>
    </ScrollView>
  );
}
