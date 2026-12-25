import { t as translate, type MessageKey, type MeView } from '@pointme/shared';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, refresh, setSignedOutHandler } from './api';

interface Session { me: MeView | null; ready: boolean; reload: () => Promise<void>; setMe: (m: MeView | null) => void; t: (k: MessageKey) => string }
const Ctx = createContext<Session | null>(null);
export function SessionProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<MeView | null>(null);
  const [ready, setReady] = useState(false);
  const reload = useCallback(async () => { setMe(await api<MeView>('GET', '/me')); }, []);
  useEffect(() => {
    setSignedOutHandler(() => setMe(null));
    void (async () => { try { if (await refresh()) await reload(); } catch { /* offline start: the login screen explains it */ } finally { setReady(true); } })();
  }, [reload]);
  const value = useMemo(() => ({ me, ready, reload, setMe, t: (k: MessageKey) => translate(me?.locale ?? 'en', k) }), [me, ready, reload]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export function useSession(): Session { const s = useContext(Ctx); if (!s) throw new Error('useSession needs SessionProvider'); return s; }
