'use client';
import { ticketName, type MeView, type SupportView } from '@pointme/shared';
import { conversationText, supportTopicOf } from '@pointme/shared/help';
import Link from 'next/link';
import { useRef, useState } from 'react';
import { Icon } from '@/components/icon';
import { ErrorNote, Pim, useAction } from '@/components/ui';
import { api } from '@/lib/api';
import { useT } from '@/lib/i18n';
import type { Turn } from './chat';

/** A support request from inside the panel. The conversation goes along only when the person ticks the box. */
export function TalkToPerson({ me, turns, onBack, onClose }: { me: MeView; turns: Turn[]; onBack: () => void; onClose: () => void }) {
  const { t, locale } = useT();
  const { busy, error, run } = useAction();
  const known = me.loginEmail ?? me.email ?? '';
  const [email, setEmail] = useState(known);
  const [message, setMessage] = useState('');
  const [attach, setAttach] = useState(false);
  const [sent, setSent] = useState<SupportView | null>(null);
  const key = useRef('');
  if (sent) return <div className="grid content-center gap-4 p-5 text-center" role="status"><Pim mood="happy" /><p className="font-display text-2xl font-bold">{t('contactSent', { n: ticketName(sent.number) })}</p><p>{t('contactNextIn')}</p><Link href={`/app/account/requests/${sent.number}`} onClick={onClose} className="btn btn-main">{t('cpView')}</Link></div>;
  const send = () => run(async () => {
    key.current ||= crypto.randomUUID();
    const talk = attach && turns.length ? `\n\n${t('attachedChat')}:\n${conversationText(locale, turns, 1900 - message.trim().length)}` : '';
    setSent(await api<SupportView>('POST', '/support', { topic: supportTopicOf(turns), message: message.trim() + talk, email, locale, requestKey: key.current }));
  });
  return (
    <form method="post" className="grid content-start gap-4 overflow-y-auto p-5" onSubmit={(e) => { e.preventDefault(); void send(); }}>
      <button type="button" onClick={onBack} className="inline-flex min-h-11 items-center gap-2 justify-self-start text-sm font-medium text-accent"><Icon name="back" size={18} />{t('goBack')}</button>
      <h3 className="text-2xl">{t('talkToPerson')}</h3><p className="text-quiet">{t('talkLead', { email: known || '…' })}</p>
      {!known && <label className="grid gap-2 font-medium">{t('contactEmail')}<input className="field" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={254} required /></label>}
      <label className="grid gap-2 font-medium">{t('contactMessage')}<textarea autoFocus className="field min-h-28" value={message} onChange={(e) => setMessage(e.target.value)} minLength={10} maxLength={1200} required /></label>
      {turns.length > 0 && <div><label className="flex min-h-11 cursor-pointer items-center gap-3 font-medium"><input type="checkbox" className="size-5 accent-accent" checked={attach} onChange={(e) => setAttach(e.target.checked)} />{t('attachChat')}</label><p className="text-sm text-quiet">{t('attachChatHint')}</p></div>}
      <ErrorNote code={error} /><button className="btn btn-main" disabled={busy}><Icon name="send" />{t('send')}</button>
    </form>
  );
}
