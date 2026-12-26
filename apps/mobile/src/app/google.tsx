import { space, type Tokens } from '@pointme/shared';
import { Redirect, useLocalSearchParams, type Href } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Button, ErrorNote } from '@/components/ui';
import { api, RequestError, saveTokens } from '@/lib/api';
import { takeGoogle } from '@/lib/google';
import { useSession } from '@/lib/session';

/** Google sends people back to pointme://google with a one-time code. It is worth nothing without the verifier on this phone. */
export default function Google() {
  const { code } = useLocalSearchParams<{ code?: string }>();
  const { me, reload, t } = useSession();
  const [error, setError] = useState<string | null>(null);
  const [next, setNext] = useState<'home' | 'settings' | null>(null);
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void (async () => {
      const saved = await takeGoogle();
      if (!code || !saved) throw new RequestError('GOOGLE_FAILED', 0);
      const body = { code, verifier: saved.verifier };
      if (saved.mode === 'add') await api('POST', '/me/google', body); else await saveTokens(await api<Tokens>('POST', '/auth/google', body));
      await reload();
      setNext(saved.mode === 'add' ? 'settings' : 'home');
    })().catch((e: unknown) => setError(e instanceof RequestError ? e.code : 'UNKNOWN'));
  }, [code, reload]);
  const home: Href = me?.name ? '/' : '/login';
  const [leave, setLeave] = useState(false);
  if (leave || next === 'home') return <Redirect href={home} />;
  if (next === 'settings') return <Redirect href={me?.name ? '/settings' : '/login'} />;
  return <View style={{ flex: 1, justifyContent: 'center', padding: space.lg, gap: space.md }}>{error ? <><ErrorNote code={error} /><Button title={t('goBack')} onPress={() => setLeave(true)} /></> : <ActivityIndicator size="large" accessibilityLabel={t('loading')} />}</View>;
}
