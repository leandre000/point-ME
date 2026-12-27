import { readLook, shadeOf, themes, type Mode, type Roles, type Shade, type ThemeName } from '@pointme/shared';
import * as SecureStore from 'expo-secure-store';
import { setBackgroundColorAsync } from 'expo-system-ui';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Appearance, useColorScheme } from 'react-native';

interface Look { c: Roles; shade: Shade; theme: ThemeName; mode: Mode; setLook: (theme: ThemeName, mode: Mode) => void }
const Ctx = createContext<Look | null>(null);
/** The keyboard, alerts and other parts drawn by the phone follow this. */
const tellPhone = (mode: Mode) => Appearance.setColorScheme(mode === 'system' ? 'auto' : mode);
/** Read at once, before the first screen is drawn, so the wrong colours never show. */
function saved() { try { return readLook(SecureStore.getItem('look')); } catch { return readLook(null); } }
const start = saved();
tellPhone(start.mode);

export function LookProvider({ children }: { children: ReactNode }) {
  const [{ theme, mode }, set] = useState(start);
  const phone = useColorScheme();
  const shade = shadeOf(mode, phone === 'dark' ? 'dark' : 'light');
  const c = themes[theme][shade];
  // Behind every screen, seen for a moment when the keyboard opens or the page changes.
  useEffect(() => { void setBackgroundColorAsync(c.background).catch(() => undefined); }, [c.background]);
  const value = useMemo<Look>(() => ({ c, shade, theme, mode, setLook: (t, m) => { set({ theme: t, mode: m }); tellPhone(m); void SecureStore.setItemAsync('look', `${t}.${m}`).catch(() => undefined); } }), [c, shade, theme, mode]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export function useLook(): Look { const l = useContext(Ctx); if (!l) throw new Error('useLook needs LookProvider'); return l; }
export const useColors = (): Roles => useLook().c;
