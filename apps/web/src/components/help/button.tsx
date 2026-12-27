'use client';
import { useState, type ComponentType } from 'react';
import { Icon } from '@/components/icon';
import { useT } from '@/lib/i18n';

type Chat = ComponentType<{ onClose: () => void; signedIn: boolean }>;

/** Opens the help assistant. Its code is fetched on the first tap, so pages stay as light as before. */
export function HelpButton({ round = false, signedIn = false, className = 'btn btn-line' }: { round?: boolean; signedIn?: boolean; className?: string }) {
  const { t } = useT();
  const [Chat, setChat] = useState<Chat | null>(null);
  const [open, setOpen] = useState(false);
  // Without a connection the code cannot arrive. The Help page is the way on, and the browser keeps it when it was opened before.
  const show = () => import('./chat').then((m) => { setChat(() => m.default); setOpen(true); }).catch(() => location.assign('/help'));
  return <>
    <button type="button" onClick={() => void show()} aria-haspopup="dialog" aria-label={round ? t('askQuestion') : undefined} className={round ? 'grid size-11 place-items-center rounded-full border border-edge bg-surface hover:bg-background' : className}><Icon name={round ? 'help' : 'chat'} />{!round && t('askQuestion')}</button>
    {open && Chat && <Chat signedIn={signedIn} onClose={() => setOpen(false)} />}
  </>;
}
