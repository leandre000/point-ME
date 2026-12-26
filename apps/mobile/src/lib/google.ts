import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';
import { API_URL } from './api';

const KEY = 'google';
const web64 = (s: string) => s.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

/**
 * Opens Google in the phone's own browser. Google refuses pages inside apps, and there the person may be signed in already.
 * The verifier is saved first, because a phone with little memory can close PointMe while the browser is open.
 * Returns the address to open next. On Android there is none: the link opens the app by itself.
 */
export async function openGoogle(mode: 'in' | 'add'): Promise<string | null> {
  const verifier = [...Crypto.getRandomBytes(32)].map((b) => b.toString(16).padStart(2, '0')).join('');
  const challenge = web64(await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, verifier, { encoding: Crypto.CryptoEncoding.BASE64 }));
  await SecureStore.setItemAsync(KEY, `${mode}|${verifier}`);
  const url = `${API_URL}/v1/auth/google/start?to=app&challenge=${challenge}`;
  if (Platform.OS === 'android') { await WebBrowser.openBrowserAsync(url); return null; }
  const done = await WebBrowser.openAuthSessionAsync(url, 'pointme://google');
  return done.type === 'success' ? done.url : null;
}

/** Works once: a second link finds nothing. */
export async function takeGoogle(): Promise<{ mode: 'in' | 'add'; verifier: string } | null> {
  const saved = await SecureStore.getItemAsync(KEY).catch(() => null);
  await SecureStore.deleteItemAsync(KEY).catch(() => undefined);
  const [mode, verifier] = (saved ?? '').split('|');
  return verifier && (mode === 'in' || mode === 'add') ? { mode, verifier } : null;
}
