'use client';
import type { MeView } from '@pointme/shared';
import { createContext, useContext } from 'react';

export const MeContext = createContext<{ me: MeView; setMe: (m: MeView) => void; reload: () => Promise<void> } | null>(null);
/** Pages under /app render only after the account has loaded. */
export function useMe() { const c = useContext(MeContext); if (!c) throw new Error('useMe works only under /app'); return c; }
