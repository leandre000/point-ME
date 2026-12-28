'use client';
import type { HelpPage } from '@pointme/shared/help';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState, type ComponentType } from 'react';
import { useT } from '@/lib/i18n';
import { useMe } from '@/lib/me';
import type { ChatProps } from './chat';

function pageOf(path: string, worker: boolean): HelpPage {
  if (path === '/app/new') return 'new';
  if (path.startsWith('/app/jobs/')) return worker ? 'offer' : 'job';
  if (path === '/app/work') return worker ? 'work' : 'findWork';
  const rest: Record<string, HelpPage> = { '/app/work/profile': 'workerProfile', '/app/alerts': 'alerts', '/app/account': 'account', '/app/account/settings': 'settings', '/app/account/privacy': 'privacy', '/app/account/requests': 'requests' };
  return rest[path] ?? (path.startsWith('/app/people/') ? 'person' : 'client');
}
/** True when a button of this width, at the right edge, would lie on something people press or type in. */
function covers(own: HTMLElement, width: number): boolean {
  const box = own.getBoundingClientRect();
  const r = { left: box.right - width, right: box.right, width, top: box.top, bottom: box.bottom, height: box.height };
  for (const x of [r.left - 4, r.left + r.width / 2, r.right + 4]) for (const y of [r.top - 4, r.top + r.height / 2, r.bottom + 4])
    if (document.elementsFromPoint(x, y).some((e) => !own.contains(e) && e.closest('.btn, button, input, select, textarea'))) return true;
  return false;
}

/** A long form or a job chat needs the whole page, and so does an open keyboard on a phone. A search box or one short field does not. */
function needsRoom(): boolean {
  const typing = document.activeElement?.matches('input:not([type=checkbox], [type=radio]), textarea, select') && matchMedia('(max-width: 767px)').matches;
  return Boolean(typing) || Boolean(document.querySelector('#chat form')) || [...document.querySelectorAll('main form')].some((f) => f.querySelector('textarea') !== null || f.querySelectorAll('input:not([type=hidden]), select').length > 3);
}

/** One button on every page after signing in. In a crowded place only the face stays, and it steps aside for chats, long forms and what it would still cover. */
export function AskPim() {
  const { t } = useT();
  const { me } = useMe();
  const path = usePathname();
  const own = useRef<HTMLButtonElement>(null);
  const [size, setSize] = useState<'full' | 'face' | 'away'>('away');
  const full = useRef(0);
  const [open, setOpen] = useState(false);
  const [Chat, setChat] = useState<ComponentType<ChatProps> | null>(null);
  useEffect(() => {
    let frame = 0;
    const check = () => { frame ||= requestAnimationFrame(() => { frame = 0; 
      const b = own.current; if (!b) return;
      if (!b.dataset['face']) full.current = b.offsetWidth;
      setSize(needsRoom() ? 'away' : !covers(b, full.current) ? 'full' : !covers(b, 58) ? 'face' : 'away');
    }); };
    check();
    const again = setInterval(check, 500);
    window.addEventListener('scroll', check, { passive: true }); window.addEventListener('resize', check);
    return () => { clearInterval(again); cancelAnimationFrame(frame); window.removeEventListener('scroll', check); window.removeEventListener('resize', check); };
  }, [path]);
  // Fetched on the first tap. Without a connection the Help page is the way on.
  const show = () => import('./chat').then((m) => { setChat(() => m.default); setOpen(true); }).catch(() => location.assign('/help'));
  return <>
    <button ref={own} type="button" onClick={() => void show()} aria-haspopup="dialog" data-face={size === 'face' || undefined} className={`fixed right-4 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-20 flex min-h-14 cursor-pointer items-center gap-2 rounded-full border border-line bg-surface py-1 pl-1.5 font-semibold shadow-lg transition-[translate] duration-150 hover:bg-tint md:right-6 md:bottom-6 ${size === 'face' ? 'pr-1.5' : 'pr-5'} ${size === 'away' ? 'invisible translate-y-3' : ''}`}>
      <svg viewBox="12 2 72 72" className="size-11" aria-hidden="true"><circle cx="48" cy="40" r="36" fill="#0B3B2E" /><circle cx="48" cy="44" r="25" fill="#fff" /><path d="M34 42q4-6 8 0M54 42q4-6 8 0" stroke="#0E1B17" strokeWidth="3.500" fill="none" strokeLinecap="round" /><path d="M37 50q11 14 22 0Z" stroke="#0E1B17" strokeWidth="3" fill="#FF6A3D" strokeLinejoin="round" /><path d="M20 26a30 30 0 0 1 56 0Z" fill="#D8F24A" /><rect x="15" y="24" width="66" height="7" rx="3.500" fill="#D8F24A" /></svg>
      <span className={size === 'face' ? 'sr-only' : ''}>{t('askPim')}</span>
    </button>
    {open && Chat && <Chat me={me} page={pageOf(path, Boolean(me.worker))} onClose={() => setOpen(false)} />}
  </>;
}
