'use client';
import { PASSWORD_MAX, PASSWORD_MIN } from '@pointme/shared';
import { useId, useState } from 'react';
import { useT } from '@/lib/i18n';

/** Pasting and password managers work. A new one says what it needs before anyone types. */
export function PasswordField({ label, value, onChange, fresh = false, min = PASSWORD_MIN, autoFocus = false }: { label: string; value: string; onChange: (v: string) => void; fresh?: boolean; min?: number; autoFocus?: boolean }) {
  const { t } = useT();
  const [shown, setShown] = useState(false);
  const id = useId();
  return (
    <div className="grid gap-2"><label htmlFor={id} className="font-medium">{label}</label>
      <div className="relative"><input id={id} className="field w-full pr-20" type={shown ? 'text' : 'password'} name="password" autoComplete={fresh ? 'new-password' : 'current-password'} autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={PASSWORD_MAX} aria-describedby={fresh ? `${id}-hint` : undefined} value={value} onChange={(e) => onChange(e.target.value)} autoFocus={autoFocus} required />
        <button type="button" aria-label={t(shown ? 'hidePasswordLabel' : 'showPasswordLabel')} className="absolute inset-y-0 right-0 min-w-16 px-3 text-sm font-semibold text-accent" onClick={() => setShown(!shown)}>{t(shown ? 'hidePassword' : 'showPassword')}</button></div>
      {fresh && <p id={`${id}-hint`} className="text-sm text-quiet">{t('passwordHint', { n: min })}</p>}
    </div>
  );
}
/** A pasted code may hold a space or a dash, so the length is cut after cleaning, not by the browser. */
export function CodeField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return <label className="grid gap-2 font-medium"><span className="break-words">{label}</span><input className="field text-2xl tracking-[.3em]" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" value={value} onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 6))} autoFocus required /></label>;
}
