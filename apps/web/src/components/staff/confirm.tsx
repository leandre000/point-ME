'use client';
import { useRef, useState, type ReactNode } from 'react';
import { ErrorNote, useAction } from '@/components/ui';
import { api } from '@/lib/api';

/** Signs this session out first, so the old one does not stay open beside the new one. */
export function SignInAgain() {
  const { busy, run } = useAction();
  return <button type="button" className="btn btn-dark justify-self-start" disabled={busy} onClick={() => void run(async () => { await api('POST', '/auth/logout'); location.assign(`/login?next=${encodeURIComponent(location.pathname + location.search)}`); })}>Sign in again</button>;
}

/** Everything dangerous goes through here: what will happen, why, and a second press. */
export function Confirm({ label, title, effect, action, onDone, children }: { label: string; title: string; effect: string; action: (reason: string) => Promise<unknown>; onDone: () => Promise<unknown>; children?: ReactNode }) {
  const box = useRef<HTMLDialogElement>(null);
  const [reason, setReason] = useState('');
  const { busy, error, run } = useAction();
  return <>
    <button type="button" className="btn btn-line justify-self-start text-urgent" onClick={() => box.current?.showModal()}>{label}</button>
    <dialog ref={box} aria-label={title} className="m-auto w-[min(440px,calc(100vw-2rem))] rounded-3xl bg-surface p-6 text-ink backdrop:bg-black/60">
      <form method="post" className="grid gap-4" onSubmit={(e) => { e.preventDefault(); void run(async () => { await action(reason); box.current?.close(); setReason(''); await onDone(); }); }}>
        <h2 className="text-2xl">{title}</h2><p>{effect}</p>{children}
        <label className="grid gap-2 font-medium">Reason, for the permanent record<textarea className="field" value={reason} onChange={(e) => setReason(e.target.value)} minLength={5} maxLength={500} required /></label>
        <ErrorNote code={error} />{error === 'SIGN_IN_AGAIN' && <SignInAgain />}
        <div className="flex flex-wrap gap-3"><button className="btn bg-urgent text-surface" disabled={busy}>{label}</button><button type="button" className="btn btn-line" onClick={() => box.current?.close()}>Go back</button></div>
      </form>
    </dialog>
  </>;
}
