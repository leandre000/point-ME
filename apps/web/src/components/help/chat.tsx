'use client';
import { getCategory, type MeView, type SiteView } from '@pointme/shared';
import { answerHelp, FIRST_TOPICS, isComplaint, PLACE_LABEL, relatedTo, say, suggestFor, topic, type Answer, type HelpPage, type Place, type Topic } from '@pointme/shared/help';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/icon';
import { Pim } from '@/components/ui';
import { api } from '@/lib/api';
import { useT } from '@/lib/i18n';
import { Complaint } from './complaint';
import { TalkToPerson } from './person';

const ADDRESS: Record<Place, string> = { app: '/get', requests: '/app/account/requests', verify: '/app/verify', details: '/app/work/details', new: '/app/new', jobs: '/app', work: '/app/work', worker: '/app/work/profile', profile: '/app/account/profile', settings: '/app/account/settings', privacy: '/app/account/privacy', plan: '/plan', gold: '/gold', signIn: '/login' };
export interface Turn { id: number; asked: string; answer: Answer }
export interface ChatProps { onClose: () => void; /** Nobody signed in: the public Help page. */ me?: MeView; page?: HelpPage }
/** Kept until the page is loaded again, for this person only, so an answer that opens a screen does not end the conversation. */
let kept: { who: string; turns: Turn[] } = { who: '', turns: [] };

/** Answers from our own help topics, on this device. Nothing typed here is stored, or sent anywhere while AI is off. */
export default function Chat({ onClose, me, page = 'client' }: ChatProps) {
  const signedIn = Boolean(me);
  const who = me?.id ?? '';
  const { t, locale } = useT();
  const box = useRef<HTMLDialogElement>(null);
  const last = useRef<HTMLDivElement>(null);
  const [turns, setTurns] = useState<Turn[]>(() => kept.who === who ? kept.turns : []);
  const [person, setPerson] = useState(false);
  /** The answers after which someone chose to tell our team. */
  const [telling, setTelling] = useState<number[]>([]);
  const [text, setText] = useState('');
  const [ai, setAi] = useState(false);
  useEffect(() => { if (signedIn) void api<SiteView>('GET', '/site').then((s) => setAi(Boolean(s.helpAi)), () => undefined); }, [signedIn]);
  useEffect(() => { box.current?.showModal(); }, []);
  useEffect(() => { kept = { who, turns }; last.current?.scrollIntoView({ block: 'start' }); }, [who, turns]);
  const add = (asked: string, answer: Answer) => setTurns((all) => [...all, { id: all.length, asked, answer }]);
  const ask = () => {
    const asked = text.trim(); if (!asked) return;
    const answer = answerHelp(asked, turns.at(-1)?.answer.topic); setText('');
    if (answer.topic || answer.service || answer.danger || answer.talk || !ai) { add(asked, answer); return; }
    void api<{ topic: string | null }>('POST', '/ai/help', { text: asked }).then((r) => topic(r.topic ?? '') ?? null, () => null).then((found) => add(asked, { ...answer, topic: found }));
  };
  const buttons = (list: Topic[]) => <ul className="flex flex-wrap gap-2">{list.map((x) => <li key={x.id}><button type="button" className="min-h-11 rounded-2xl border border-edge bg-surface px-4 py-2 text-left text-sm font-medium hover:bg-background" onClick={() => add(say(locale, x.q), { danger: false, topic: x, service: null })}>{say(locale, x.q)}</button></li>)}</ul>;
  const choices = buttons(signedIn ? suggestFor(page) : FIRST_TOPICS.map((id) => topic(id)!));
  const asked = turns.flatMap((x) => x.answer.topic?.id ?? []);
  const write = signedIn ? <button type="button" className="btn btn-line" onClick={() => setPerson(true)}><Icon name="chat" />{t('talkToPerson')}</button> : <Link className="btn btn-line" href="/contact" onClick={onClose}>{t('contactSupport')}</Link>;
  const reply = ({ danger, topic: x, service, talk, near }: Answer, newest: boolean, id: number) => <>
    {danger && <div className="grid gap-3 rounded-2xl bg-urgent-soft p-4 text-urgent"><p className="font-semibold">{t('helpDanger')}</p><a href="tel:112" className="btn bg-urgent text-surface"><Icon name="phone" />{t('call112')}</a></div>}
    {x && me && isComplaint(x.id) ? <>{x.id === 'wrong' ? <p>{t('cpSorry')}</p> : <p>{say(locale, x.a)}</p>}{x.id === 'wrong' || telling.includes(id) ? <Complaint about={x.id} me={me} onClose={onClose} /> : <button type="button" className="btn btn-main justify-self-start" onClick={() => setTelling((all) => [...all, id])}>{t('cpTell')}</button>}</>
      : x && <><p>{say(locale, x.a)}</p>{x.to && !(signedIn && x.to === 'signIn') && <Link href={ADDRESS[x.to]} onClick={onClose} className="btn btn-main justify-self-start">{t(PLACE_LABEL[x.to])}</Link>}{newest && relatedTo(x, asked).length > 0 && <><p className="mt-1 text-sm text-quiet">{t('alsoAsk')}</p>{buttons(relatedTo(x, asked))}</>}</>}
    {service && <><p>{t('helpService', { service: getCategory(service).label[locale] })}</p><Link href={`/app/new?kind=${service}`} onClick={onClose} className="btn btn-main justify-self-start">{t('postJob')}</Link></>}
    {talk && !danger && (talk === 'person' ? <><p>{t('talkLead', { email: me?.loginEmail ?? me?.email ?? '…' })}</p>{write}</> : talk === 'who' ? <><p>{t('pimWho')}</p>{write}</> : <><p>{t(talk === 'thanks' ? 'pimThanks' : 'helpHello')}</p>{newest && choices}</>)}
    {!x && !service && (!talk || danger) && (danger ? write : <><p>{t(near ? 'helpNear' : 'helpUnsure')}</p>{near ? buttons(near) : choices}{write}</>)}
  </>;
  return (
    <dialog ref={box} onClose={onClose} aria-labelledby="help-title" className="fixed inset-x-0 top-auto bottom-0 m-0 h-[85dvh] w-full max-w-none overflow-hidden rounded-t-3xl bg-surface p-0 text-ink backdrop:bg-black/60 sm:left-auto sm:right-5 sm:bottom-5 sm:h-[min(640px,85dvh)] sm:w-[420px] sm:rounded-3xl">
      <div className="flex h-full flex-col">
        <header className="flex items-center justify-between gap-3 border-b border-line py-2 pr-2 pl-5"><div><h2 id="help-title" className="text-xl">{t(signedIn ? 'askPim' : 'help')}</h2>{signedIn && <p className="text-sm text-quiet">{t('chatWithUs')}</p>}</div><button type="button" onClick={() => box.current?.close()} aria-label={t('close')} className="grid size-11 place-items-center rounded-full hover:bg-background"><Icon name="close" /></button></header>
        {person && me ? <TalkToPerson me={me} turns={turns} onBack={() => setPerson(false)} onClose={onClose} /> : <>
        <div className="flex-1 overflow-y-auto p-5" tabIndex={0} role="log" aria-label={t('help')}>
          <div className="grid gap-4"><Pim mood="happy" /><p className="text-lg font-semibold">{t('helpHello')}</p><p className="text-sm text-quiet">{t(ai ? 'helpLimitsAi' : 'helpLimits')}</p>{!turns.length && choices}</div>
          {turns.map((x) => <div key={x.id} ref={x.id === turns.length - 1 ? last : undefined} className="grid gap-3 pt-5"><p className="max-w-[85%] justify-self-end rounded-2xl rounded-br-md bg-action px-4 py-3 break-words text-on-action">{x.asked}</p><div className="grid gap-3 rounded-2xl rounded-bl-md bg-background p-4">{reply(x.answer, x.id === turns.length - 1, x.id)}</div></div>)}
          <Link href="/help" onClick={onClose} className="mt-5 inline-block py-3 text-sm font-medium text-accent underline underline-offset-4">{t('allHelp')}</Link>{signedIn ? <button type="button" onClick={() => setPerson(true)} className="ml-6 inline-block cursor-pointer py-3 text-sm font-medium text-accent underline underline-offset-4">{t('talkToPerson')}</button> : <Link href="/contact" onClick={onClose} className="ml-6 inline-block py-3 text-sm font-medium text-accent underline underline-offset-4">{t('contactSupport')}</Link>}
        </div>
        <form method="post" onSubmit={(e) => { e.preventDefault(); ask(); }} className="flex gap-2 border-t border-line p-3"><input className="field min-w-0 flex-1" value={text} onChange={(e) => setText(e.target.value)} maxLength={200} aria-label={t('askQuestion')} placeholder={t('askQuestion')} autoComplete="off" /><button className="btn btn-dark px-4" aria-label={t('send')}><Icon name="send" /></button></form></>}
      </div>
    </dialog>
  );
}
