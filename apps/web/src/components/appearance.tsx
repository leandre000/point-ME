'use client';
import { MODES, readLook, THEMES, themes, type MessageKey, type Mode, type Shade, type ThemeName } from '@pointme/shared';
import { useRouter } from 'next/navigation';
import { useState, useSyncExternalStore, type CSSProperties } from 'react';
import { useT } from '@/lib/i18n';
import { Icon } from './icon';

const MODE: Record<Mode, MessageKey> = { system: 'modeSystem', light: 'modeLight', dark: 'modeDark' };
const THEME: Record<ThemeName, MessageKey> = { pine: 'themePine', lake: 'themeLake', clay: 'themeClay' };
const dark = '(prefers-color-scheme: dark)';
const watch = (cb: () => void) => { const m = matchMedia(dark); m.addEventListener('change', cb); return () => m.removeEventListener('change', cb); };

const fill = (backgroundColor: string): CSSProperties => ({ backgroundColor });
/** A small drawing of a page in the colours it would have. */
function Preview({ name, shade }: { name: ThemeName; shade: Shade }) {
  const p = themes[name][shade];
  return (
    <span aria-hidden="true" className="grid gap-2 rounded-xl border p-2" style={{ backgroundColor: p.background, borderColor: p.line }}>
      <span className="flex items-center gap-2 rounded-lg p-2" style={fill(p.surface)}><span className="size-5 rounded-md" style={fill(p.accent)} /><span className="grid flex-1 gap-1"><span className="h-1.5 w-4/5 rounded-full" style={fill(p.text)} /><span className="h-1 w-1/2 rounded-full" style={fill(p.quiet)} /></span></span>
      <span className="h-4 rounded-full" style={fill(p.main)} /><span className="h-3 w-3/5 rounded-full" style={fill(p.action)} />
    </span>
  );
}
export function Appearance() {
  const { t } = useT();
  const router = useRouter();
  const [{ theme, mode }, set] = useState(() => readLook(typeof document === 'undefined' ? null : /(?:^|; )pm_look=([a-z.]+)/.exec(document.cookie)?.[1]));
  const phone: Shade = useSyncExternalStore(watch, () => matchMedia(dark).matches, () => false) ? 'dark' : 'light';
  const choose = (next: { theme: ThemeName; mode: Mode }) => { document.cookie = `pm_look=${next.theme}.${next.mode}; path=/; max-age=31536000; samesite=lax`; set(next); router.refresh(); };
  return (
    <section className="card grid gap-4"><h2 className="text-2xl">{t('appearance')}</h2>
      <div className="flex flex-wrap gap-2">{MODES.map((m) => <button key={m} type="button" aria-pressed={mode === m} onClick={() => choose({ theme, mode: m })} className={`min-h-11 cursor-pointer rounded-full border px-4 font-medium ${mode === m ? 'border-action bg-action text-on-action' : 'border-edge bg-surface hover:bg-tint'}`}>{t(MODE[m])}</button>)}</div>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(6.5rem,1fr))] gap-3">{THEMES.map((n) => <button key={n} type="button" aria-pressed={theme === n} onClick={() => choose({ theme: n, mode })} className={`grid cursor-pointer gap-2 rounded-2xl border-2 p-1.5 pb-3 font-semibold ${theme === n ? 'border-accent' : 'border-line'}`}><Preview name={n} shade={mode === 'system' ? phone : mode} /><span className="flex items-center justify-center gap-1">{theme === n && <Icon name="checkCircle" size={18} className="text-accent" />}{t(THEME[n])}</span></button>)}</div>
      <p className="text-sm text-quiet">{t('appearanceHint')}</p>
    </section>
  );
}
