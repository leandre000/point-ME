import type { IncomingHttpHeaders } from 'node:http';

/** A name the owner recognises in the list of signed-in devices. Only a label: it decides nothing. The app says what it is, a browser is read from its usual header. */
export function deviceName(h: IncomingHttpHeaders): string {
  const app = String(h['x-pm-app'] ?? '');
  if (app === 'android') return 'PointMe, Android';
  if (app === 'ios') return 'PointMe, iPhone';
  const ua = String(h['user-agent'] ?? '');
  if (/okhttp/i.test(ua)) return 'PointMe, Android'; // Apps from before the header.
  const browser = /Edg/.test(ua) ? 'Edge' : /OPR|Opera/.test(ua) ? 'Opera' : /SamsungBrowser/.test(ua) ? 'Samsung Internet' : /Firefox|FxiOS/.test(ua) ? 'Firefox' : /Chrome|CriOS/.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : '';
  const system = /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iPhone' : /Windows/.test(ua) ? 'Windows' : /Macintosh/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : '';
  return [browser, system].filter(Boolean).join(', ');
}
