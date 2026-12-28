'use client';
import { dateText, knows, LOCALE_NAMES, LOCALES, t, type Locale, type MessageKey, type Values } from '@pointme/shared';
import { useRouter } from 'next/navigation';
import { createContext, use, useContext, useMemo, useState, type ReactNode } from 'react';
import { Icon } from '@/components/icon';
import { loadTexts, untilTexts } from './texts';

interface Language { locale: Locale; t: (key: MessageKey, values?: Values) => string; date: (iso: string) => string; /** False when the language could not be loaded. Then the old one stays. */ setLocale: (l: Locale) => Promise<boolean> }
const Context = createContext<Language | null>(null);

export const hasChosenLanguage = () => /(^|; )pm_lang=/.test(document.cookie);

/** On a slow connection the page is already there to read, and wakes up when its language has arrived. On the server every language is known. */
function Known({ locale, children }: { locale: Locale; children: ReactNode }) { if (!knows(locale)) use(untilTexts(locale)); return children; }

export function LanguageProvider({ initial, children }: { initial: Locale; children: ReactNode }) {
  const [locale, set] = useState(initial);
  const value = useMemo<Language>(() => ({
    locale,
    t: (key, values) => t(locale, key, values),
    date: (iso) => dateText(locale, iso),
    setLocale: async (l) => {
      try { await loadTexts(l); } catch { return false; }
      document.cookie = `pm_lang=${l}; path=/; max-age=31536000; samesite=lax`; document.documentElement.lang = l; set(l);
      return true;
    },
  }), [locale]);
  return <Known locale={locale}><Context value={value}>{children}</Context></Known>;
}
export function useT(): Language { const c = useContext(Context); if (!c) throw new Error('LanguageProvider is missing'); return c; }

export function LanguagePicker({ light = false, refresh = false, compact = false }: { light?: boolean; /** Only a globe on a phone, so the header stays on one line. */ compact?: boolean; /** For pages rendered on the server, which need to be fetched again. */ refresh?: boolean }) {
  const router = useRouter();
  const { locale, t: say, setLocale } = useT();
  const choose = async (l: Locale) => {
    if (!await setLocale(l)) return;
    const url = new URL(location.href);
    if (url.searchParams.has('lang')) { url.searchParams.delete('lang'); router.replace(url.pathname + url.search); } // A shared link's language would win over the choice.
    else if (refresh) router.refresh();
  };
  const list = (
    <select aria-label={say('language')} value={locale} onChange={(e) => void choose(e.target.value as Locale)}
      className={`min-h-11 min-w-0 max-w-full cursor-pointer rounded-full border px-3 text-sm font-medium ${compact ? 'max-sm:absolute max-sm:inset-0 max-sm:opacity-0' : 'max-sm:w-30 max-sm:px-2'} ${light ? 'border-bar-quiet bg-bar text-on-bar' : 'border-edge bg-surface'}`}>
      {LOCALES.map((l) => <option key={l} value={l} lang={l}>{LOCALE_NAMES[l]}</option>)}
    </select>
  );
  if (!compact) return list;
  return <span className="relative grid min-h-11 min-w-11 place-items-center rounded-full max-sm:focus-within:outline-3 max-sm:focus-within:outline-current"><Icon name="globe" className="sm:hidden" />{list}</span>;
}
