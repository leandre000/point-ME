'use client';
import { readLook, THEMES, themes, type MessageKey, type ThemeName } from '@pointme/shared';
import { useRouter } from 'next/navigation';
import { useState, type CSSProperties } from 'react';
import { useT } from '@/lib/i18n';
import { Icon } from './icon';

const THEME: Record<ThemeName, MessageKey> = { white: 'themeWhite', green: 'themeGreen', dark: 'themeDark' };
const fill = (backgroundColor: string): CSSProperties => ({ backgroundColor });
/** A small drawing of a page in the colours it would have. */
function Preview({ name }: { name: ThemeName }) {
  const p = themes[name];
  return (
    <span aria-hidden="true" className="grid gap-2 rounded-xl border p-2" style={{ backgroundColor: p.background, borderColor: p.line }}>
      <span className="flex items-center gap-2 rounded-lg p-2" style={fill(p.surface)}><span className="size-5 rounded-md" style={fill(p.accent)} /><span className="grid flex-1 gap-1"><span className="h-1.5 w-4/5 rounded-full" style={fill(p.text)} /><span className="h-1 w-1/2 rounded-full" style={fill(p.quiet)} /></span></span>
      <span className="h-4 rounded-full" style={fill(p.main)} /><span className="h-3 w-3/5 rounded-full" style={fill(p.action)} />
    </span>
  );
}
/** Shown after signing in only: in the settings, and `small` in the account menu. */
export function Appearance({ small = false }: { small?: boolean }) {
  const { t } = useT();
  const router = useRouter();
  const [theme, set] = useState(() => readLook(typeof document === 'undefined' ? null : /(?:^|; )pm_look=([a-z.]+)/.exec(document.cookie)?.[1]));
  const choose = (next: ThemeName) => { document.cookie = `pm_look=${next}; path=/; max-age=31536000; samesite=lax`; set(next); router.refresh(); };
  if (small) return (
    <div role="group" aria-label={t('appearance')} className="flex flex-wrap items-center gap-2 px-5 py-3"><span className="w-full font-semibold">{t('appearance')}</span>
      {THEMES.map((n) => <button key={n} type="button" aria-pressed={theme === n} onClick={() => choose(n)} className={`inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border px-3 text-sm font-medium ${theme === n ? 'border-action bg-action text-on-action' : 'border-edge bg-surface hover:bg-tint'}`}><span aria-hidden="true" className="size-4 rounded-full border border-edge" style={fill(themes[n].background)} />{t(THEME[n])}</button>)}
    </div>
  );
  return (
    <section className="card grid gap-4"><h2 className="text-2xl">{t('appearance')}</h2>
      <div className="grid grid-cols-3 gap-2 max-[18rem]:grid-cols-1 sm:gap-3">{THEMES.map((n) => <button key={n} type="button" aria-pressed={theme === n} onClick={() => choose(n)} className={`grid cursor-pointer gap-2 rounded-2xl border-2 p-1.5 pb-3 font-semibold ${theme === n ? 'border-accent' : 'border-line'}`}><Preview name={n} /><span className="flex items-center justify-center gap-1">{theme === n && <Icon name="checkCircle" size={18} className="text-accent" />}{t(THEME[n])}</span></button>)}</div>
      <p className="text-sm text-quiet">{t('appearanceHint')}</p>
    </section>
  );
}
