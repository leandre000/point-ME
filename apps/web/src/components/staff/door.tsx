'use client';
import { passwordProblem, SUPER_PASSWORD_MIN, type StaffDoorResult, type StaffDoorView } from '@pointme/shared';
import { useState } from 'react';
import { CodeField, PasswordField } from '@/components/password';
import { ErrorNote, useAction } from '@/components/ui';
import { api } from '@/lib/api';

/** Before the staff pages of a super admin. A new browser also needs a code by email, and the first time a password is chosen here. */
export function StaffDoor({ door, onOpen }: { door: StaffDoorView; onOpen: () => Promise<unknown> }) {
  const { busy, error, setError, run } = useAction();
  const [set, setSet] = useState(!door.hasPassword);
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const send = () => run(async () => {
    const problem = set ? passwordProblem(password, { email: door.email, min: SUPER_PASSWORD_MIN }) : null;
    if (problem) { setError(problem); return; }
    const { needsCode } = await api<StaffDoorResult>('POST', '/me/staff-door', { password, ...(set ? { set } : {}), ...(sent ? { code } : {}) });
    if (needsCode) setSent(true); else await onOpen();
  });
  const start = (on: boolean) => { setSet(on); setSent(false); setCode(''); setPassword(''); setError(null); };
  return (
    <form method="post" className="card mx-auto grid w-full max-w-md gap-4" onSubmit={(e) => { e.preventDefault(); void send(); }}>
      <h1 className="text-3xl">{sent ? 'Enter your code' : set ? 'Choose your staff password' : 'Open the staff pages'}</h1>
      <p className="text-quiet">{sent ? (set ? 'The code proves that this is your address. Then the password is saved and the staff pages open.' : 'This browser is new to us. After the code we remember it.') : set ? `You need it each time you open the staff pages, also after Google. We email a code to ${door.email} first.` : 'Your password, also when you signed in with Google or a code.'}</p>
      {/* For password managers, so they save it under the right address. */}
      <input type="email" name="email" autoComplete="username" value={door.email} readOnly hidden />
      {sent ? <CodeField label={`6-digit code sent to ${door.email}`} value={code} onChange={setCode} /> : <PasswordField key={String(set)} label={set ? 'New password' : 'Password'} value={password} onChange={setPassword} fresh={set} min={SUPER_PASSWORD_MIN} />}
      <ErrorNote code={error} />
      <button className="btn btn-main" disabled={busy}>{sent ? 'Confirm' : set ? 'Send code' : 'Open'}</button>
      {sent ? <button type="button" className="btn btn-line" onClick={() => start(set)}>Start again</button> : door.hasPassword && <button type="button" className="min-h-11 text-sm font-medium text-accent" onClick={() => start(!set)}>{set ? 'I know my password' : 'Forgot password?'}</button>}
    </form>
  );
}
