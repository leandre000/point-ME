'use client';
import { dateText, LOCALE_NAMES, LOCALES, t, type Locale, type MessageKey, type Values } from '@pointme/shared';
import { useRouter } from 'next/navigation';
import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { Icon } from '@/components/icon';

interface Language { locale: Locale; t: (key: MessageKey, values?: Values) => string; date: (iso: string) => string; setLocale: (l: Locale) => void }
const Context = createContext<Language | null>(null);

export const hasChosenLanguage = () => /(^|; )pm_lang=/.test(document.cookie);

export function LanguageProvider({ initial, children }: { initial: Locale; children: ReactNode }) {
  const [locale, set] = useState(initial);
  const value = useMemo<Language>(() => ({
    locale,
    t: (key, values) => t(locale, key, values),
    date: (iso) => dateText(locale, iso),
    setLocale: (l) => { document.cookie = `pm_lang=${l}; path=/; max-age=31536000; samesite=lax`; document.documentElement.lang = l; set(l); },
  }), [locale]);
  return <Context value={value}>{children}</Context>;
}
export function useT(): Language { const c = useContext(Context); if (!c) throw new Error('LanguageProvider is missing'); return c; }

export function LanguagePicker({ light = false, refresh = false, compact = false }: { light?: boolean; /** Only a globe on a phone, so the header stays on one line. */ compact?: boolean; /** For pages rendered on the server, which need to be fetched again. */ refresh?: boolean }) {
  const router = useRouter();
  const { locale, t: say, setLocale } = useT();
  const choose = (l: Locale) => {
    setLocale(l);
    const url = new URL(location.href);
    if (url.searchParams.has('lang')) { url.searchParams.delete('lang'); router.replace(url.pathname + url.search); } // A shared link's language would win over the choice.
    else if (refresh) router.refresh();
  };
  const list = (
    <select aria-label={say('language')} value={locale} onChange={(e) => choose(e.target.value as Locale)}
      className={`min-h-11 min-w-0 max-w-full cursor-pointer rounded-full border px-3 text-sm font-medium ${compact ? 'max-sm:absolute max-sm:inset-0 max-sm:opacity-0' : 'max-sm:w-30 max-sm:px-2'} ${light ? 'border-white/40 bg-action text-on-action' : 'border-edge bg-surface'}`}>
      {LOCALES.map((l) => <option key={l} value={l} lang={l}>{LOCALE_NAMES[l]}</option>)}
    </select>
  );
  if (!compact) return list;
  return <span className="relative grid min-h-11 min-w-11 place-items-center rounded-full max-sm:focus-within:outline-3 max-sm:focus-within:outline-current"><Icon name="globe" className="sm:hidden" />{list}</span>;
}
