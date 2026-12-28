import type { ReactNode } from 'react';
import { space } from '@pointme/shared';
import { KeyboardAvoidingView, Linking, Platform, RefreshControl, ScrollView } from 'react-native';
import { Button, ErrorNote, Heading, Waiting } from '@/components/ui';
import { signOut } from '@/lib/api';
import { useColors } from '@/lib/look';

/** One staff tab: a title, what the server said, and the list. */
export function StaffPage({ title, ready, error, reload, children }: { /** Only when it says more than the bar above. */ title?: string; ready: boolean; error: string | null; reload: () => Promise<void>; children: ReactNode }) {
  const c = useColors();
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}><ScrollView keyboardShouldPersistTaps="handled" refreshControl={<RefreshControl refreshing={false} tintColor={c.accent} onRefresh={() => void reload()} />} contentContainerStyle={{ padding: space.md, gap: space.md, paddingBottom: 60 }}>
      {title ? <Heading>{title}</Heading> : null}{ready ? <ErrorNote code={error} /> : <Waiting error={error} retry={reload} />}{ready ? children : null}
    </ScrollView></KeyboardAvoidingView>
  );
}
/** What went wrong, and a new sign-in when the last one is too long ago for this. */
export function StaffError({ code }: { code: string | null }) { return <><ErrorNote code={code} />{code === 'SIGN_IN_AGAIN' ? <Button title="Sign in again" onPress={() => void signOut()} /> : null}</>; }
export const call = (phone: string): void => void Linking.openURL(`tel:${phone}`).catch(() => undefined);
export const when = (at: string) => new Date(at).toLocaleString('en-GB', { timeZone: 'Africa/Kigali', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
