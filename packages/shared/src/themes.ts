/**
 * Colours by what they are for, never by what they look like. The website and the app read the same table.
 * Every pair that carries words or icons is measured in themes.spec.ts, for every theme, in light and dark.
 */
export interface Roles {
  /** Behind everything. */ background: string;
  /** Cards, boxes and bars. */ surface: string;
  text: string;
  /** Second-line text. */ quiet: string;
  /** Thin lines between things. Decoration only. */ line: string;
  /** The border of something you can press or type in. */ edge: string;
  /** The one button that matters most on a screen. */ main: string; onMain: string;
  /** Other strong buttons, and what is chosen. */ action: string; onAction: string;
  /** Icons and links. */ accent: string;
  /** Behind a service icon. */ tint: string;
  urgent: string; urgentSoft: string;
  info: string; infoSoft: string;
  success: string;
}
export const THEMES = ['pine', 'lake', 'clay'] as const;
export type ThemeName = (typeof THEMES)[number];
export const MODES = ['system', 'light', 'dark'] as const;
export type Mode = (typeof MODES)[number];
export type Shade = 'light' | 'dark';

/** Danger and information look the same in every theme, so nobody has to learn them again. */
const meaning = {
  light: { urgent: '#B42318', urgentSoft: '#FDE8E4', info: '#14506E', infoSoft: '#CFE8F5', success: '#1F6B50' },
  dark: { urgent: '#FFB4A6', urgentSoft: '#4B1B14', info: '#A9D8F0', infoSoft: '#12384C', success: '#7FD0AE' },
} as const;

export const themes: Record<ThemeName, Record<Shade, Roles>> = {
  pine: {
    light: { background: '#F2F6F4', surface: '#FFFFFF', text: '#0E1B17', quiet: '#52635C', line: '#DDE6E1', edge: '#75857D', main: '#D8F24A', onMain: '#06261D', action: '#0B3B2E', onAction: '#FFFFFF', accent: '#1F6B50', tint: '#E3F1E9', ...meaning.light },
    dark: { background: '#0C1512', surface: '#16221D', text: '#EEF5F1', quiet: '#A9BAB2', line: '#2A3933', edge: '#74897F', main: '#D8F24A', onMain: '#06261D', action: '#2A7459', onAction: '#FFFFFF', accent: '#7FD0AE', tint: '#1E3329', ...meaning.dark },
  },
  lake: {
    light: { background: '#F1F5FA', surface: '#FFFFFF', text: '#0D1A2B', quiet: '#4F6074', line: '#DAE3EE', edge: '#73849A', main: '#FFD54A', onMain: '#0B2545', action: '#12396B', onAction: '#FFFFFF', accent: '#1D5FA8', tint: '#E1ECF9', ...meaning.light },
    dark: { background: '#0B121C', surface: '#15202E', text: '#EDF3FA', quiet: '#A8B7C9', line: '#273548', edge: '#75889F', main: '#FFD54A', onMain: '#0B2545', action: '#2A65A8', onAction: '#FFFFFF', accent: '#8DBDF2', tint: '#1B2F47', ...meaning.dark },
  },
  clay: {
    light: { background: '#FAF5F0', surface: '#FFFFFF', text: '#24150D', quiet: '#6B574A', line: '#EADFD4', edge: '#8A7566', main: '#F2C14E', onMain: '#3A1D0E', action: '#6B3A20', onAction: '#FFFFFF', accent: '#7F4A28', tint: '#F6E6D8', ...meaning.light },
    dark: { background: '#17100C', surface: '#241A14', text: '#F8F0E9', quiet: '#C4B1A3', line: '#3A2C23', edge: '#937D6C', main: '#F2C14E', onMain: '#3A1D0E', action: '#8F4E2B', onAction: '#FFFFFF', accent: '#E5B08A', tint: '#3A281D', ...meaning.dark },
  },
};
export const shadeOf = (mode: Mode, phone: Shade | null | undefined): Shade => (mode === 'system' ? (phone === 'dark' ? 'dark' : 'light') : mode);
/** What was saved earlier, or the usual look when it is missing or unknown. */
export function readLook(saved: string | null | undefined): { theme: ThemeName; mode: Mode } {
  const [theme, mode] = (saved ?? '').split('.');
  return { theme: THEMES.find((x) => x === theme) ?? 'pine', mode: MODES.find((x) => x === mode) ?? 'system' };
}

const light = (hex: string) => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i]!, 0);
/** WCAG 2.2 contrast between two colours, from 1 to 21. */
export function contrast(a: string, b: string): number {
  const [x, y] = [light(a), light(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
