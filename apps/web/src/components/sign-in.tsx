'use client';
import { askUntilAnswered, type MeView, type SiteView } from '@pointme/shared';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { api } from '@/lib/api';
import { useT } from '@/lib/i18n';
import { useMe } from '@/lib/me';
import { ErrorNote, useAction, useEarlyForm } from './ui';

/** Whether Google is switched on. Off until the server answers, so no button appears that cannot work. Email is always there. */
export function useSite(): SiteView {
  const [site, setSite] = useState<SiteView>({ sandbox: false });
  useEffect(() => askUntilAnswered(() => api<SiteView>('GET', '/site', undefined, { quiet: true }), setSite), []);
  return site;
}

const WAIT = 60; // The server sends one code a minute to each address.

/** Emails a code and checks it. The same steps sign in and make a new account. `add` puts the address on the account that is signed in. */
export function CodeForm({ add = false, onSent, onDone }: { add?: boolean; onSent?: (sent: boolean) => void; onDone: () => Promise<void> | void }) {
  const { t, locale } = useT();
  const { busy, error, setError, run } = useAction();
  const [to, setTo] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [wait, setWait] = useState(0);
  const form = useRef<HTMLFormElement>(null);
  const ready = useEarlyForm(form, { email: setTo });
  useEffect(() => { if (!wait) return; const id = setTimeout(() => setWait(wait - 1), 1000); return () => clearTimeout(id); }, [wait]);
  const show = (on: boolean) => { setSent(on); setCode(''); onSent?.(on); };
  const ask = async () => { await api('POST', add ? '/me/contact' : '/auth/otp', { email: to, locale }); setWait(WAIT); show(true); };
  const submit = () => run(async () => {
    if (!sent) return ask();
    await api('POST', add ? '/me/contact/verify' : '/auth/verify', { email: to, code });
    await onDone();
  });
  return (
    <form method="post" ref={form} className="grid gap-4" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
      {/* A pasted code may hold a space or a dash, so the length is cut after cleaning, not by the browser. */}
      {sent ? <div key="code" className="grid gap-2"><label className="grid gap-2 font-medium"><span className="break-words">{t('codeSent', { to })}</span><input className="field text-2xl tracking-[.3em]" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} autoFocus required /></label><p className="text-sm text-quiet">{t('codeSpam')}</p></div>
        : <label key="email" className="grid gap-2 font-medium">{t('emailAddress')}<input className="field" type="email" name="email" autoComplete="email" maxLength={254} value={to} onChange={(e) => setTo(e.target.value)} required /></label>}
      <ErrorNote code={error} />
      <button className="btn btn-main" disabled={busy || !ready}>{busy ? t('loading') : t(!sent ? 'sendCode' : add ? 'confirmCode' : 'signIn')}</button>
      {sent && <div className="flex flex-wrap items-center justify-between gap-x-4 text-sm font-medium">
        <button type="button" className="min-h-11 text-accent" onClick={() => { show(false); setError(null); }}>{t('otherEmail')}</button>
        {wait ? <span className="text-quiet">{t('sendAgainIn', { n: wait })}</span> : <button type="button" className="min-h-11 text-accent" disabled={busy} onClick={() => void run(ask)}>{t('sendAgain')}</button>}
      </div>}
    </form>
  );
}

/** A plain link, not a Next link, so nothing is loaded before it is pressed. */
export function GoogleLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} className="btn btn-line">
      <svg viewBox="0 0 48 48" className="size-5" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" /><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" /><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" /><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" /></svg>
      {children}
    </a>
  );
}

/** Pages that lead to a phone call ask for a number first. It is typed, not checked, and it never signs anyone in. */
export function NeedsContact({ children }: { children: ReactNode }) {
  const { t } = useT();
  const { me, setMe } = useMe();
  const { busy, error, run } = useAction();
  const [contactPhone, setNumber] = useState('');
  if (me.contactPhone) return children;
  return (
    <form method="post" className="card mx-auto grid max-w-sm gap-4" onSubmit={(e) => { e.preventDefault(); void run(async () => setMe(await api<MeView>('PATCH', '/me', { contactPhone }))); }}>
      <h1 className="text-3xl">{t('askContact')}</h1><p className="text-quiet">{t('askContactHint')}</p>
      <label className="grid gap-2 font-medium">{t('contactNumber')}<input className="field" type="tel" autoComplete="tel" placeholder="078 000 0000" value={contactPhone} onChange={(e) => setNumber(e.target.value)} required /></label>
      <ErrorNote code={error} /><button className="btn btn-main" disabled={busy}>{t('continue')}</button>
    </form>
  );
}

/** The ways into this account, with a button to add or change each one. */
export function WaysIn({ error }: { error: string | null }) {
  const { t } = useT();
  const { me, reload } = useMe();
  const site = useSite();
  const [open, setOpen] = useState(false);
  return (
    <section className="card grid gap-2"><h2 className="text-2xl">{t('waysIn')}</h2>{!(me.loginEmail && me.google) && site.google && <p className="text-quiet">{t('waysInHint')}</p>}
      <ErrorNote code={error} />
      <ul className="divide-y divide-line">
        <li className="grid gap-4 py-3"><div className="flex flex-wrap items-center justify-between gap-3"><span className="min-w-0"><span className="block font-medium">{t('byEmail')}</span><span className="block break-words text-sm text-quiet">{me.loginEmail ?? t('notAdded')}</span></span><button type="button" className="btn btn-line shrink-0" aria-expanded={open} aria-label={`${t(me.loginEmail ? 'change' : 'add')}: ${t('byEmail')}`} onClick={() => setOpen(!open)}>{t(open ? 'goBack' : me.loginEmail ? 'change' : 'add')}</button></div>
          {open && <CodeForm add onDone={async () => { await reload(); setOpen(false); }} />}</li>
        {(site.google || me.google) && <li className="flex flex-wrap items-center justify-between gap-3 py-3"><span><span className="block font-medium">Google</span><span className="block text-sm text-quiet">{t(me.google ? 'connected' : 'notAdded')}</span></span>{!me.google && <GoogleLink href="/login/google?add=1">{t('add')}<span className="sr-only">: Google</span></GoogleLink>}</li>}
      </ul>
    </section>
  );
}
