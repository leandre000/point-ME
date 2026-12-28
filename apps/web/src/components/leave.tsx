'use client';
import { useRef } from 'react';
import { api } from '@/lib/api';
import { useT } from '@/lib/i18n';
import { Icon } from './icon';
import { ErrorNote, useAction } from './ui';

/** Asks first, because a new sign-in costs a code or a password. */
export function SignOut() {
  const { t } = useT();
  const { busy, error, run } = useAction();
  const box = useRef<HTMLDialogElement>(null);
  return <>
    <button type="button" className="btn btn-line" onClick={() => box.current?.showModal()}><Icon name="signOut" />{t('signOut')}</button>
    <dialog ref={box} aria-labelledby="leave" className="m-auto w-[min(24rem,90vw)] rounded-3xl bg-surface p-6 text-ink backdrop:bg-black/50">
      <div className="grid gap-5"><h2 id="leave" className="text-2xl">{t('signOutAsk')}</h2><ErrorNote code={error} />
        <div className="flex flex-wrap gap-3"><button type="button" className="btn btn-line grow" onClick={() => box.current?.close()}>{t('cancel')}</button><button type="button" className="btn btn-dark grow" disabled={busy} onClick={() => void run(async () => { await api('POST', '/auth/logout'); location.assign('/'); })}>{t('signOut')}</button></div></div>
    </dialog>
  </>;
}
