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
/** True when the button would lie on something people press or type in. */
function covers(own: HTMLElement): boolean {
  const r = own.getBoundingClientRect();
  for (const x of [r.left - 4, r.left + r.width / 2, r.right + 4]) for (const y of [r.top - 4, r.top + r.height / 2, r.bottom + 4])
    if (document.elementsFromPoint(x, y).some((e) => !own.contains(e) && e.closest('.btn, button, input, select, textarea'))) return true;
  return false;
}

/** One button on every page after signing in. It steps aside for chats, forms and anything it would cover. */
export function AskPim() {
  const { t } = useT();
  const { me } = useMe();
  const path = usePathname();
  const own = useRef<HTMLButtonElement>(null);
  const [away, setAway] = useState(true);
  const [open, setOpen] = useState(false);
  const [Chat, setChat] = useState<ComponentType<ChatProps> | null>(null);
  useEffect(() => {
    let frame = 0;
    const check = () => { frame ||= requestAnimationFrame(() => { frame = 0; if (own.current) setAway(Boolean(document.querySelector('main form')) || covers(own.current)); }); };
    check();
    const again = setInterval(check, 500);
    window.addEventListener('scroll', check, { passive: true }); window.addEventListener('resize', check);
    return () => { clearInterval(again); cancelAnimationFrame(frame); window.removeEventListener('scroll', check); window.removeEventListener('resize', check); };
  }, [path]);
  // Fetched on the first tap. Without a connection the Help page is the way on.
  const show = () => import('./chat').then((m) => { setChat(() => m.default); setOpen(true); }).catch(() => location.assign('/help'));
  return <>
    <button ref={own} type="button" onClick={() => void show()} aria-haspopup="dialog" className={`fixed right-4 bottom-4 z-40 flex min-h-14 cursor-pointer items-center gap-2 rounded-full border border-line bg-surface py-1 pr-5 pl-1.5 font-semibold shadow-lg transition-[opacity,translate,visibility] duration-150 hover:bg-tint sm:right-6 sm:bottom-6 ${away ? 'invisible translate-y-3 opacity-0' : ''}`}>
      <svg viewBox="12 2 72 72" className="size-11" aria-hidden="true"><circle cx="48" cy="40" r="36" fill="#0B3B2E" /><circle cx="48" cy="44" r="25" fill="#fff" /><path d="M34 42q4-6 8 0M54 42q4-6 8 0" stroke="#0E1B17" strokeWidth="3.500" fill="none" strokeLinecap="round" /><path d="M37 50q11 14 22 0Z" stroke="#0E1B17" strokeWidth="3" fill="#FF6A3D" strokeLinejoin="round" /><path d="M20 26a30 30 0 0 1 56 0Z" fill="#D8F24A" /><rect x="15" y="24" width="66" height="7" rx="3.500" fill="#D8F24A" /></svg>
      {t('askPim')}
    </button>
    {open && Chat && <Chat me={me} page={pageOf(path, Boolean(me.worker))} onClose={() => setOpen(false)} />}
  </>;
}
