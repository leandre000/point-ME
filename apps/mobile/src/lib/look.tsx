import { barShade, mapStyle, readLook, shadeOf, themes, type Roles, type Shade, type ThemeName } from '@pointme/shared';
import * as SecureStore from 'expo-secure-store';
import { setBackgroundColorAsync } from 'expo-system-ui';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Appearance } from 'react-native';

interface Look { c: Roles; shade: Shade; /** Of the bars, where the clock and the battery of the phone stand. */ bar: Shade; theme: ThemeName; setLook: (theme: ThemeName) => void }
const Ctx = createContext<Look | null>(null);
/** The keyboard, alerts and other parts drawn by the phone follow the app, not the setting of the phone. */
const tellPhone = (theme: ThemeName) => Appearance.setColorScheme(shadeOf(theme));
/** Read at once, before the first screen is drawn, so the wrong colours never show. */
function saved() { try { return readLook(SecureStore.getItem('look')); } catch { return readLook(null); } }
const start = saved();
tellPhone(start);

export function LookProvider({ children }: { children: ReactNode }) {
  const [theme, set] = useState(start);
  const c = themes[theme];
  // Behind every screen, seen for a moment when the keyboard opens or the page changes.
  useEffect(() => { void setBackgroundColorAsync(c.background).catch(() => undefined); }, [c.background]);
  const value = useMemo<Look>(() => ({ c, shade: shadeOf(theme), bar: barShade(theme), theme, setLook: (x) => { set(x); tellPhone(x); void SecureStore.setItemAsync('look', x).catch(() => undefined); } }), [c, theme]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export function useLook(): Look { const l = useContext(Ctx); if (!l) throw new Error('useLook needs LookProvider'); return l; }
export const useMapStyle = (): string => mapStyle(useLook().shade === 'dark');
export const useColors = (): Roles => useLook().c;
