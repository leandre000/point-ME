import { passwordProblem, space, SUPER_PASSWORD_MIN, type StaffDoorResult, type StaffDoorView } from '@pointme/shared';
import * as SecureStore from 'expo-secure-store';
import { useState, type ReactNode } from 'react';
import { CodeField, PasswordField } from '@/components/password';
import { Button, ErrorNote, Form, T, Waiting } from '@/components/ui';
import { api } from '@/lib/api';
import { useAction, useApi } from '@/lib/hooks';
import { useSession } from '@/lib/session';

/** What the server knows this phone by. It opens nothing without the password. */
const DEVICE = 'staffDevice';

/** The staff tabs of a super admin open with a password. Other staff go straight in. */
export function StaffDoor({ children }: { children: ReactNode }) {
  const { me } = useSession();
  return me?.role === 'super' ? <Door>{children}</Door> : children;
}
function Door({ children }: { children: ReactNode }) {
  const { data, error, reload } = useApi<StaffDoorView>('/me/staff-door');
  if (data?.open) return children;
  return <Form contentContainerStyle={{ padding: space.lg, gap: space.lg }}>{data ? <Ask door={data} onOpen={reload} /> : <Waiting error={error} retry={reload} />}</Form>;
}
function Ask({ door, onOpen }: { door: StaffDoorView; onOpen: () => Promise<unknown> }) {
  const { busy, error, setError, run } = useAction();
  const [set, setSet] = useState(!door.hasPassword);
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const send = () => run(async () => {
    const problem = set ? passwordProblem(password, { email: door.email, min: SUPER_PASSWORD_MIN }) : null;
    if (problem) { setError(problem); return; }
    const device = await SecureStore.getItemAsync(DEVICE).catch(() => null);
    const res = await api<StaffDoorResult>('POST', '/me/staff-door', { password, ...(set ? { set } : {}), ...(sent ? { code } : {}), ...(device ? { device } : {}) });
    if (res.device) await SecureStore.setItemAsync(DEVICE, res.device).catch(() => undefined);
    if (res.needsCode) setSent(true); else await onOpen();
  });
  const start = (on: boolean) => { setSet(on); setSent(false); setCode(''); setPassword(''); setError(null); };
  const enter = () => { if (!busy) void send(); };
  return <>
    <T v="title">{sent ? 'Enter your code' : set ? 'Choose your staff password' : 'Open the staff pages'}</T>
    <T>{sent ? 'The code proves that this is your address.' : set ? `You need it each time you open the staff pages, also after Google. We email a code to ${door.email} first.` : 'Your password, also when you signed in with Google or a code.'}</T>
    {sent ? <CodeField label={`6-digit code sent to ${door.email}`} value={code} onChange={setCode} onEnter={enter} /> : <PasswordField label={set ? 'New password' : 'Password'} value={password} onChange={setPassword} onEnter={enter} fresh={set} min={SUPER_PASSWORD_MIN} />}
    <ErrorNote code={error} />
    <Button title={sent ? 'Confirm' : set ? 'Send code' : 'Open'} tone="main" busy={busy} disabled={sent ? code.length !== 6 : !password} onPress={enter} />
    {sent ? <Button title="Start again" tone="line" onPress={() => start(set)} /> : door.hasPassword ? <Button title={set ? 'I know my password' : 'Forgot password?'} tone="line" onPress={() => start(!set)} /> : null}
  </>;
}
