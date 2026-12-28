import type { MessageKey } from './i18n.js';
import type { SpokenLanguage } from './schemas.js';
import type { HoursView } from './types.js';

export const LOCALES = ['rw', 'en', 'fr'] as const;
export type Locale = (typeof LOCALES)[number];
export const LOCALE_NAMES: Record<Locale, string> = { rw: 'Ikinyarwanda', en: 'English', fr: 'Français' };
/** Languages a person can say they speak. */
export const SPOKEN_NAMES: Record<SpokenLanguage, string> = { ...LOCALE_NAMES, sw: 'Kiswahili' };

export type Values = Record<string, string | number>;

/** The texts of one language. */
export type Texts = Record<string, string>;
/** The server and the app know every language. The website gives a browser only the one it reads, so pages stay small on a slow connection. */
const known: Partial<Record<Locale, Texts>> = {};
export const learn = (locale: Locale, texts: Texts): void => { known[locale] = texts; };
export const knows = (locale: Locale): boolean => Boolean(known[locale]);
const said = (locale: Locale, key: string): string | undefined => (known[locale] ?? Object.values(known)[0])?.[key];

export function t(locale: Locale, key: MessageKey, values: Values = {}): string {
  return (said(locale, key) ?? '').replace(/\{(\w+)\}/g, (whole, name: string) => String(values[name] ?? whole));
}

/** The server sends a code and an English sentence. People read the sentence in their own language. */
export function errorText(locale: Locale, code: string): string {
  const key = `error.${code}`;
  return t(locale, said(locale, key) === undefined ? 'error.UNKNOWN' : (key as MessageKey));
}

export function etaText(locale: Locale, minutes: number): string {
  if (minutes < 120) return t(locale, 'minutes', { n: minutes });
  return t(locale, 'hours', { n: Math.round(minutes / 60) });
}

/** The privacy screens of both apps: what, and who sees it. */
export const WHO_SEES: ReadonlyArray<readonly [MessageKey, MessageKey]> = [['seesProfile', 'seesProfileWho'], ['seesPlace', 'seesPlaceWho'], ['seesFiles', 'seesFilesWho'], ['seesOffers', 'seesOffersWho'], ['seesMessages', 'seesMessagesWho']];

const DAYS: Record<Locale, readonly string[]> = {
  en: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
  rw: ['Ku wa mbere', 'Ku wa kabiri', 'Ku wa gatatu', 'Ku wa kane', 'Ku wa gatanu', 'Ku wa gatandatu', 'Ku cyumweru'],
  fr: ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'],
};
/** 1 is Monday. Low-cost phones often lack Kinyarwanda day names, so we carry our own. */
export const dayName = (locale: Locale, day: number): string => (DAYS[locale] ?? DAYS.en)[day - 1] ?? '';
/** Such as "Monday to Friday, Sunday. 08:00 to 17:00". Three days or more in a row become a range. */
export function hoursText(locale: Locale, h: HoursView): string {
  const runs: number[][] = [];
  for (const d of h.days) { const last = runs.at(-1); if (last && last.at(-1) === d - 1) last.push(d); else runs.push([d]); }
  const range = (from: string, to: string) => t(locale, 'dayRange', { from, to });
  // Only English writes day names with a capital inside a sentence.
  const name = (d: number) => locale === 'en' ? dayName(locale, d) : dayName(locale, d).toLowerCase();
  const days = runs.flatMap((r) => r.length > 2 ? [range(name(r[0]!), name(r.at(-1)!))] : r.map(name)).join(', ');
  return `${days.slice(0, 1).toUpperCase()}${days.slice(1)}. ${range(h.opensAt, h.closesAt)}`;
}

export const MONTHS: Record<Locale, readonly string[]> = {
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  rw: ['Mutarama', 'Gashyantare', 'Werurwe', 'Mata', 'Gicurasi', 'Kamena', 'Nyakanga', 'Kanama', 'Nzeri', 'Ukwakira', 'Ugushyingo', 'Ukuboza'],
  fr: ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'],
};
/** A language chosen in a newer release is unknown here after going back a release. English is better than an error. */
const monthsOf = (locale: Locale): readonly string[] => MONTHS[locale] ?? MONTHS.en;
/** Kigali is UTC+2 all year, so the date and time there are these. */
const kigali = (iso: string) => new Date(new Date(iso).getTime() + 2 * 3_600_000);
/** Browsers and low-cost phones have no Kinyarwanda dates, and quietly show English ones. */
export const dateText = (locale: Locale, iso: string): string => { const d = kigali(iso); return `${d.getUTCDate()} ${monthsOf(locale)[d.getUTCMonth()]}`; };
/** A chosen day and time, always in Kigali time. */
export const momentText = (locale: Locale, iso: string): string => { const d = kigali(iso); const day = dayName(locale, d.getUTCDay() || 7); return `${locale === 'en' ? day : day.toLowerCase()} ${dateText(locale, iso)}, ${d.toISOString().slice(11, 16)}`; };
export const monthText = (locale: Locale, month: string): string => `${monthsOf(locale)[Number(month.slice(5)) - 1]} ${month.slice(0, 4)}`;
/** The name of one bar: a day, or a month when all time is shown. */
export const barText = (locale: Locale, from: string, period: 'week' | 'month' | 'all'): string => period === 'all' ? monthText(locale, from.slice(0, 7)) : dateText(locale, `${from}T10:00:00Z`);
/** A day and time that reads the same in every language, for alerts: 29/12, 10:00. */
export const momentShort = (at: Date | string): string => { const s = kigali(new Date(at).toISOString()).toISOString(); return `${s.slice(8, 10)}/${s.slice(5, 7)}, ${s.slice(11, 16)}`; };
