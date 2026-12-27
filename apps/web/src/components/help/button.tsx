'use client';
import { useState, type ComponentType } from 'react';
import type { ChatProps } from './chat';
import { Icon } from '@/components/icon';
import { useT } from '@/lib/i18n';

/** On the public Help page. After signing in there is `AskPim`. Its code is fetched on the first tap, so pages stay as light as before. */
export function HelpButton({ className = 'btn btn-line' }: { className?: string }) {
  const { t } = useT();
  const [Chat, setChat] = useState<ComponentType<ChatProps> | null>(null);
  const [open, setOpen] = useState(false);
  // Without a connection the code cannot arrive. The Help page is the way on, and the browser keeps it when it was opened before.
  const show = () => import('./chat').then((m) => { setChat(() => m.default); setOpen(true); }).catch(() => location.assign('/help'));
  return <>
    <button type="button" onClick={() => void show()} aria-haspopup="dialog" className={className}><Icon name="chat" />{t('askQuestion')}</button>
    {open && Chat && <Chat onClose={() => setOpen(false)} />}
  </>;
}
