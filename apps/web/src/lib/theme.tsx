'use client';
import { readLook, themes, type ThemeName } from '@pointme/shared';
import { createContext, useContext, useEffect, useSyncExternalStore, type ReactNode } from 'react';

/** The html element holds the theme, so every part of the page and every open tab reads the same one. */
const First = createContext<ThemeName>('white');
const watchers = new Set<() => void>();
const watch = (tell: () => void) => { watchers.add(tell); return () => { watchers.delete(tell); }; };
const painted = (): ThemeName => readLook(document.documentElement.dataset['theme']);
const kept = (): ThemeName => readLook(/(?:^|; )pm_look=([a-z.]+)/.exec(document.cookie)?.[1]);
function paint(theme: ThemeName) {
  if (painted() === theme) return;
  document.documentElement.dataset['theme'] = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', themes[theme].bar);
  for (const tell of watchers) tell();
}
let others: BroadcastChannel | null = null;

/** The colours change first, then the choice is kept. No server is asked, so it works at once, also without a connection. */
export function chooseTheme(theme: ThemeName): void {
  paint(theme);
  document.cookie = `pm_look=${theme}; path=/; max-age=31536000; samesite=lax`;
  others?.postMessage(theme);
}
/** While React takes over the page it must see what the server saw. After that it sees the page itself. */
export function useTheme(): ThemeName { const first = useContext(First); return useSyncExternalStore(watch, painted, () => first); }

export function ThemeProvider({ initial, children }: { initial: ThemeName; children: ReactNode }) {
  useEffect(() => {
    // A page brought back by the browser, or a tab that slept through the message, looks at the cookie again.
    const look = () => { if (!document.hidden) paint(kept()); };
    if ('BroadcastChannel' in window) { others = new BroadcastChannel('pm-theme'); others.onmessage = (e) => paint(readLook(String(e.data))); }
    window.addEventListener('pageshow', look);
    document.addEventListener('visibilitychange', look);
    return () => { others?.close(); others = null; window.removeEventListener('pageshow', look); document.removeEventListener('visibilitychange', look); };
  }, []);
  return <First value={initial}>{children}</First>;
}
