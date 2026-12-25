'use client';
import { LOCALE_NAMES, LOCALES, t, type Locale, type MessageKey, type Values } from '@pointme/shared';
import { useRouter } from 'next/navigation';
import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';

interface Language { locale: Locale; t: (key: MessageKey, values?: Values) => string; date: (iso: string) => string; setLocale: (l: Locale) => void }
const Context = createContext<Language | null>(null);
const DATES: Record<Locale, string> = { en: 'en-GB', fr: 'fr-FR', rw: 'rw-RW' };

export const hasChosenLanguage = () => /(^|; )pm_lang=/.test(document.cookie);

export function LanguageProvider({ initial, children }: { initial: Locale; children: ReactNode }) {
  const [locale, set] = useState(initial);
  const value = useMemo<Language>(() => ({
    locale,
    t: (key, values) => t(locale, key, values),
    date: (iso) => new Date(iso).toLocaleDateString(DATES[locale], { day: 'numeric', month: 'long', timeZone: 'Africa/Kigali' }),
    setLocale: (l) => { document.cookie = `pm_lang=${l}; path=/; max-age=31536000; samesite=lax`; document.documentElement.lang = l; set(l); },
  }), [locale]);
  return <Context value={value}>{children}</Context>;
}
export function useT(): Language { const c = useContext(Context); if (!c) throw new Error('LanguageProvider is missing'); return c; }

export function LanguagePicker({ light = false, refresh = false }: { light?: boolean; /** For pages rendered on the server, which need to be fetched again. */ refresh?: boolean }) {
  const router = useRouter();
  const { locale, t: say, setLocale } = useT();
  return (
    <select aria-label={say('language')} value={locale} onChange={(e) => { setLocale(e.target.value as Locale); if (refresh) router.refresh(); }}
      className={`min-h-11 cursor-pointer rounded-full border px-3 text-sm font-medium max-sm:w-26 ${light ? 'border-white/40 bg-pine text-white' : 'border-slate/50 bg-white'}`}>
      {LOCALES.map((l) => <option key={l} value={l} lang={l}>{LOCALE_NAMES[l]}</option>)}
    </select>
  );
}
