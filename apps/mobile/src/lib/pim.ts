import { usePathname } from 'expo-router';
import { useEffect, useState, useSyncExternalStore, type RefObject } from 'react';
import type { ViewInstance } from 'react-native';

/** Buttons and boxes on the screen, so the floating button can step aside for them. Each belongs to the screen it was made on. */
interface Thing { path: string; ref: RefObject<ViewInstance | null> }
const things = new Set<Thing>();
export function useKeepClear(ref: RefObject<ViewInstance | null>): void {
  const now = usePathname();
  const [path] = useState(now);
  useEffect(() => { const x = { path, ref }; things.add(x); return () => { things.delete(x); }; }, [path, ref]);
}

export interface Box { x: number; y: number; width: number; height: number }
const touches = (a: Box, b: Box) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
/** Whether anything on this screen lies under the box. */
export async function covered(path: string, box: Box): Promise<boolean> {
  const boxes = await Promise.all([...things].filter((x) => x.path === path).map((x) => new Promise<Box | null>((done) => {
    if (!x.ref.current) { done(null); return; }
    const late = setTimeout(() => done(null), 200); // A view that has just gone never answers.
    x.ref.current.measureInWindow((left, y, width, height) => { clearTimeout(late); done({ x: left, y, width, height }); });
  })));
  return boxes.some((b) => b !== null && b.height > 0 && touches(b, box));
}

let busy = 0;
const watchers = new Set<() => void>();
const tell = () => { for (const w of watchers) w(); };
/** While a chat or a form is on the screen. */
export function usePimAway(on: boolean): void { useEffect(() => { if (!on) return; busy++; tell(); return () => { busy--; tell(); }; }, [on]); }
export const useBusy = (): boolean => useSyncExternalStore((cb) => { watchers.add(cb); return () => { watchers.delete(cb); }; }, () => busy > 0);
