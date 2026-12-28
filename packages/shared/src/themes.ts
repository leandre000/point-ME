/**
 * Colours by what they are for, never by what they look like. The website and the app read the same table.
 * Every pair that carries words or icons is measured in themes.spec.ts, for every theme.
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
  /** The bars at the top and bottom, the first screen of the website and its footer. */ bar: string; onBar: string; barQuiet: string;
  /** The line under the chosen tab, and other marks on a bar. */ barMark: string;
  /** The pin of the logo on a bar. */ barLogo: string;
  /** The badge of a paying member. Used for nothing else. */ gold: string; onGold: string;
}
/** Three simple choices, in the order they are offered. White is for everyone who has not chosen, also when their phone is dark. */
export const THEMES = ['white', 'dark', 'green'] as const;
export type ThemeName = (typeof THEMES)[number];
export type Shade = 'light' | 'dark';

/** Danger and information look the same in both light themes, so nobody has to learn them again. */
const meaning = {
  light: { urgent: '#B42318', urgentSoft: '#FDE8E4', info: '#14506E', infoSoft: '#CFE8F5', success: '#1F6B50' },
  dark: { urgent: '#FFB4A6', urgentSoft: '#4B1B14', info: '#A9D8F0', infoSoft: '#12384C', success: '#7FD0AE' },
} as const;

const paid = { gold: '#F4C542', onGold: '#3B2A00' } as const;

export const themes: Record<ThemeName, Roles> = {
  white: { background: '#F6F7F7', surface: '#FFFFFF', text: '#111A17', quiet: '#55625C', line: '#E2E7E4', edge: '#76837D', main: '#D8F24A', onMain: '#06261D', action: '#0B3B2E', onAction: '#FFFFFF', accent: '#1F6B50', tint: '#EDF3F0', ...meaning.light, bar: '#FFFFFF', onBar: '#111A17', barQuiet: '#55625C', barMark: '#1F6B50', barLogo: '#0B3B2E', ...paid },
  green: { background: '#F1F5F2', surface: '#FFFFFF', text: '#0B1F18', quiet: '#4C5E55', line: '#D5E1DA', edge: '#6C7D74', main: '#D8F24A', onMain: '#06261D', action: '#0B3B2E', onAction: '#FFFFFF', accent: '#17593F', tint: '#DDEBE3', ...meaning.light, success: '#17593F', bar: '#0B3B2E', onBar: '#FFFFFF', barQuiet: '#C3D9CF', barMark: '#D8F24A', barLogo: '#D8F24A', ...paid },
  dark: { background: '#0C1512', surface: '#16221D', text: '#EEF5F1', quiet: '#A9BAB2', line: '#2A3933', edge: '#74897F', main: '#D8F24A', onMain: '#06261D', action: '#2A7459', onAction: '#FFFFFF', accent: '#7FD0AE', tint: '#1E3329', ...meaning.dark, bar: '#16221D', onBar: '#EEF5F1', barQuiet: '#A9BAB2', barMark: '#7FD0AE', barLogo: '#D8F24A', ...paid },
};
export const shadeOf = (theme: ThemeName): Shade => (theme === 'dark' ? 'dark' : 'light');
/** Whether the words on the bars are light. The bars of Green are dark although its pages are light. */
export const barShade = (theme: ThemeName): Shade => (theme === 'white' ? 'light' : 'dark');
/**
 * What was saved earlier, or White when it is missing or unknown.
 * Until version 1.8 there were three colours with a light and a dark side. Pine keeps its look. Lake and Clay become White.
 */
export function readLook(saved: string | null | undefined): ThemeName {
  const known = THEMES.find((x) => x === saved);
  if (known) return known;
  const [old, mode] = (saved ?? '').split('.');
  return old !== 'pine' ? 'white' : mode === 'dark' ? 'dark' : mode === 'light' ? 'green' : 'white';
}

const light = (hex: string) => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i]!, 0);
/** WCAG 2.2 contrast between two colours, from 1 to 21. */
export function contrast(a: string, b: string): number {
  const [x, y] = [light(a), light(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
