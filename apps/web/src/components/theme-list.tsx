'use client';
import { THEMES, themes, type MessageKey, type ThemeName } from '@pointme/shared';
import { useT } from '@/lib/i18n';
import { chooseTheme, useTheme } from '@/lib/theme';

export const THEME_NAME: Record<ThemeName, MessageKey> = { white: 'themeWhite', green: 'themeGreen', dark: 'themeDark' };
/** One choice, saved at once. Each line shows the bar, the page and the main button of its theme. */
export function ThemeList() {
  const { t } = useT();
  const chosen = useTheme();
  return (
    <fieldset className="card grid gap-1"><legend className="contents"><span className="font-display text-2xl font-bold">{t('theme')}</span></legend>
      <p className="text-sm text-quiet">{t('themeHint')}</p>
      <div className="mt-2 divide-y divide-line">{THEMES.map((n) => { const p = themes[n]; return (
        <label key={n} className="flex min-h-16 cursor-pointer items-center gap-4 py-2 font-medium has-focus-visible:outline-3 has-focus-visible:outline-accent">
          <input type="radio" name="theme" value={n} checked={chosen === n} onChange={() => chooseTheme(n)} className="size-6 shrink-0 cursor-pointer accent-accent" />
          <span className="min-w-0 grow">{t(THEME_NAME[n])}{n === 'white' && <span className="font-normal text-quiet"> ({t('themeDefault')})</span>}</span>
          <span aria-hidden="true" className="grid h-11 w-16 shrink-0 grid-rows-[1fr_2fr] overflow-hidden rounded-lg border border-edge" style={{ backgroundColor: p.background }}><span className="border-b" style={{ backgroundColor: p.bar, borderColor: p.line }} /><span className="m-1.5 w-1/2 rounded-full" style={{ backgroundColor: p.main }} /></span>
        </label>); })}</div>
    </fieldset>
  );
}
