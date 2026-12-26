import { errorText, etaText, LOCALES, t as translate, type Locale, type MessageKey, type MeView, type Values } from '@pointme/shared';
import * as SecureStore from 'expo-secure-store';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, refresh, RequestError, setSignedOutHandler } from './api';

/** offline: there is a saved session but no connection. The person keeps it and can try again. */
type Start = 'loading' | 'offline' | 'ready';
interface Session {
  me: MeView | null; start: Start; begin: () => Promise<void>; reload: () => Promise<void>; setMe: (m: MeView | null) => void;
  locale: Locale; setLocale: (l: Locale) => void; t: (k: MessageKey, v?: Values) => string; problem: (code: string) => string; eta: (minutes: number) => string; date: (iso: string) => string; moment: (iso: string) => string; month: (yearMonth: string) => string;
}
const Ctx = createContext<Session | null>(null);
const MONTHS: Record<Locale, string[]> = {
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  fr: ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'],
  rw: ['Mutarama', 'Gashyantare', 'Werurwe', 'Mata', 'Gicurasi', 'Kamena', 'Nyakanga', 'Kanama', 'Nzeri', 'Ukwakira', 'Ugushyingo', 'Ukuboza'],
};

export function SessionProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<MeView | null>(null);
  const [start, setStart] = useState<Start>('loading');
  const [picked, setPicked] = useState<Locale>('rw');
  const reload = useCallback(async () => { setMe(await api<MeView>('GET', '/me')); }, []);
  const begin = useCallback(async () => {
    setStart('loading');
    const saved = await SecureStore.getItemAsync('locale').catch(() => null);
    if (LOCALES.includes(saved as Locale)) setPicked(saved as Locale);
    try { if (await refresh()) await reload(); setStart('ready'); } catch (e) { setStart(e instanceof RequestError && e.status !== 0 && e.status < 500 ? 'ready' : 'offline'); }
  }, [reload]);
  useEffect(() => { setSignedOutHandler(() => setMe(null)); void begin(); }, [begin]);
  const setLocale = useCallback((l: Locale) => { setPicked(l); void SecureStore.setItemAsync('locale', l).catch(() => undefined); }, []);
  const locale = me?.name ? me.locale : picked;
  const value = useMemo<Session>(() => ({
    me, start, begin, reload, setMe, locale, setLocale,
    t: (k, v) => translate(locale, k, v), problem: (code) => errorText(locale, code), eta: (m) => etaText(locale, m),
    // Kigali is UTC+2 all year. Low-cost Android builds often lack date names for Kinyarwanda.
    date: (iso) => { const d = new Date(new Date(iso).getTime() + 2 * 3_600_000); return `${d.getUTCDate()} ${MONTHS[locale][d.getUTCMonth()]}`; },
    moment: (iso) => { const d = new Date(new Date(iso).getTime() + 2 * 3_600_000); return `${d.getUTCDate()} ${MONTHS[locale][d.getUTCMonth()]}, ${d.toISOString().slice(11, 16)}`; },
    month: (ym) => `${MONTHS[locale][Number(ym.slice(5)) - 1]} ${ym.slice(0, 4)}`,
  }), [me, start, begin, reload, locale, setLocale]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export function useSession(): Session { const s = useContext(Ctx); if (!s) throw new Error('useSession needs SessionProvider'); return s; }
