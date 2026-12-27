import { dateText, errorText, etaText, LOCALES, momentText, monthText, t as translate, type Locale, type MessageKey, type MeView, type Values } from '@pointme/shared';
import * as SecureStore from 'expo-secure-store';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { api, refresh, RequestError, setSignedOutHandler } from './api';

/** offline: there is a saved session but no connection. The person keeps it and can try again. */
type Start = 'loading' | 'offline' | 'ready';
interface Session {
  me: MeView | null; start: Start; begin: () => Promise<void>; reload: () => Promise<void>; setMe: (m: MeView | null) => void;
  locale: Locale; setLocale: (l: Locale) => void; t: (k: MessageKey, v?: Values) => string; problem: (code: string) => string; eta: (minutes: number) => string; date: (iso: string) => string; moment: (iso: string) => string; month: (yearMonth: string) => string;
}
const Ctx = createContext<Session | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<MeView | null>(null);
  const [start, setStart] = useState<Start>('loading');
  const [picked, setPicked] = useState<Locale>('rw');
  // The language tapped on the sign-in screen wins over the one the account had, as on the website.
  const tapped = useRef<Locale | null>(null);
  const reload = useCallback(async () => {
    const m = await api<MeView>('GET', '/me');
    const l = tapped.current;
    tapped.current = null;
    setMe(l && m.name && m.locale !== l ? await api<MeView>('PATCH', '/me', { locale: l }).catch(() => m) : m);
  }, []);
  const begin = useCallback(async () => {
    setStart('loading');
    const saved = await SecureStore.getItemAsync('locale').catch(() => null);
    if (LOCALES.includes(saved as Locale)) setPicked(saved as Locale);
    try { if (await refresh()) await reload(); setStart('ready'); } catch (e) { setStart(e instanceof RequestError && e.status !== 0 && e.status < 500 ? 'ready' : 'offline'); }
  }, [reload]);
  useEffect(() => { setSignedOutHandler(() => setMe(null)); void begin(); }, [begin]);
  const setLocale = useCallback((l: Locale) => { setPicked(l); tapped.current = l; void SecureStore.setItemAsync('locale', l).catch(() => undefined); }, []);
  const locale = me?.name ? me.locale : picked;
  const value = useMemo<Session>(() => ({
    me, start, begin, reload, setMe, locale, setLocale,
    t: (k, v) => translate(locale, k, v), problem: (code) => errorText(locale, code), eta: (m) => etaText(locale, m),
    date: (iso) => dateText(locale, iso), moment: (iso) => momentText(locale, iso), month: (ym) => monthText(locale, ym),
  }), [me, start, begin, reload, locale, setLocale]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export function useSession(): Session { const s = useContext(Ctx); if (!s) throw new Error('useSession needs SessionProvider'); return s; }
