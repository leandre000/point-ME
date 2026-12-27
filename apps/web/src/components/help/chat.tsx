'use client';
import { getCategory, type SiteView } from '@pointme/shared';
import { answerHelp, FIRST_TOPICS, PLACE_LABEL, say, topic, type Answer, type Place } from '@pointme/shared/help';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/icon';
import { Pim } from '@/components/ui';
import { api } from '@/lib/api';
import { useT } from '@/lib/i18n';

const ADDRESS: Record<Place, string> = { new: '/app/new', jobs: '/app', work: '/app/work', worker: '/app/work/profile', profile: '/app/account/profile', settings: '/app/account/settings', privacy: '/app/account/privacy', plan: '/plan', signIn: '/login' };
interface Turn { id: number; asked: string; answer: Answer }

/** Answers from our own help topics, on this device. Nothing typed here is kept, or sent anywhere while AI is off. */
export default function Chat({ onClose, signedIn }: { onClose: () => void; signedIn: boolean }) {
  const { t, locale } = useT();
  const box = useRef<HTMLDialogElement>(null);
  const last = useRef<HTMLDivElement>(null);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [text, setText] = useState('');
  const [ai, setAi] = useState(false);
  useEffect(() => { if (signedIn) void api<SiteView>('GET', '/site').then((s) => setAi(Boolean(s.helpAi)), () => undefined); }, [signedIn]);
  useEffect(() => { box.current?.showModal(); }, []);
  useEffect(() => { last.current?.scrollIntoView({ block: 'start' }); }, [turns]);
  const add = (asked: string, answer: Answer) => setTurns((all) => [...all, { id: all.length, asked, answer }]);
  const ask = () => {
    const asked = text.trim(); if (!asked) return;
    const answer = answerHelp(asked); setText('');
    if (answer.topic || answer.service || answer.danger || !ai) { add(asked, answer); return; }
    void api<{ topic: string | null }>('POST', '/ai/help', { text: asked }).then((r) => topic(r.topic ?? '') ?? null, () => null).then((found) => add(asked, { ...answer, topic: found }));
  };
  const choices = <ul className="flex flex-wrap gap-2">{FIRST_TOPICS.filter((id) => !signedIn || id !== 'code').map((id) => topic(id)!).map((x) => <li key={x.id}><button type="button" className="min-h-11 rounded-2xl border border-edge bg-surface px-4 py-2 text-left text-sm font-medium hover:bg-background" onClick={() => add(say(locale, x.q), { danger: false, topic: x, service: null })}>{say(locale, x.q)}</button></li>)}</ul>;
  const write = <Link className="btn btn-line" href="/contact" onClick={onClose}>{t('contactSupport')}</Link>;
  const reply = ({ danger, topic: x, service }: Answer) => <>
    {danger && <div className="grid gap-3 rounded-2xl bg-urgent-soft p-4 text-urgent"><p className="font-semibold">{t('helpDanger')}</p><a href="tel:112" className="btn bg-urgent text-surface"><Icon name="phone" />{t('call112')}</a></div>}
    {x && <><p>{say(locale, x.a)}</p>{x.to && !(signedIn && x.to === 'signIn') && <Link href={ADDRESS[x.to]} onClick={onClose} className="btn btn-main justify-self-start">{t(PLACE_LABEL[x.to])}</Link>}</>}
    {service && <><p>{t('helpService', { service: getCategory(service).label[locale] })}</p><Link href={`/app/new?kind=${service}`} onClick={onClose} className="btn btn-main justify-self-start">{t('postJob')}</Link></>}
    {!x && !service && (danger ? write : <><p>{t('helpUnsure')}</p>{choices}{write}</>)}
  </>;
  return (
    <dialog ref={box} onClose={onClose} aria-labelledby="help-title" className="fixed inset-x-0 top-auto bottom-0 m-0 h-[85dvh] w-full max-w-none overflow-hidden rounded-t-3xl bg-surface p-0 text-ink backdrop:bg-black/60 sm:left-auto sm:right-5 sm:bottom-5 sm:h-[min(640px,85dvh)] sm:w-[420px] sm:rounded-3xl">
      <div className="flex h-full flex-col">
        <header className="flex items-center justify-between gap-3 border-b border-line py-2 pr-2 pl-5"><h2 id="help-title" className="text-xl">{t('help')}</h2><button type="button" onClick={() => box.current?.close()} aria-label={t('close')} className="grid size-11 place-items-center rounded-full hover:bg-background"><Icon name="close" /></button></header>
        <div className="flex-1 overflow-y-auto p-5" tabIndex={0} role="log" aria-label={t('help')}>
          <div className="grid gap-4"><Pim mood="happy" /><p className="text-lg font-semibold">{t('helpHello')}</p><p className="text-sm text-quiet">{t(ai ? 'helpLimitsAi' : 'helpLimits')}</p>{!turns.length && choices}</div>
          {turns.map((x) => <div key={x.id} ref={x.id === turns.length - 1 ? last : undefined} className="grid gap-3 pt-5"><p className="max-w-[85%] justify-self-end rounded-2xl rounded-br-md bg-action px-4 py-3 break-words text-on-action">{x.asked}</p><div className="grid gap-3 rounded-2xl rounded-bl-md bg-background p-4">{reply(x.answer)}</div></div>)}
          <Link href="/help" onClick={onClose} className="mt-5 inline-block py-3 text-sm font-medium text-accent underline underline-offset-4">{t('allHelp')}</Link><Link href="/contact" onClick={onClose} className="ml-6 inline-block py-3 text-sm font-medium text-accent underline underline-offset-4">{t('contactSupport')}</Link>
        </div>
        <form onSubmit={(e) => { e.preventDefault(); ask(); }} className="flex gap-2 border-t border-line p-3"><input className="field min-w-0 flex-1" value={text} onChange={(e) => setText(e.target.value)} maxLength={200} aria-label={t('askQuestion')} placeholder={t('askQuestion')} autoComplete="off" /><button className="btn btn-dark px-4" aria-label={t('send')}><Icon name="send" /></button></form>
      </div>
    </dialog>
  );
}
