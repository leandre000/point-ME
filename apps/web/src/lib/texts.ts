import { knows, learn, type Locale, type Texts } from '@pointme/shared';

/** One file for each language and release: app/text/[file]/route.ts. */
export const textsUrl = (l: Locale) => `/text/${l}.js?v=${process.env.PUBLIC_VERSION}`;

const waiting = new Map<Locale, Promise<void>>();
/** The page asks for its own language early, in layout.tsx. The browser then does not fetch the same file twice. */
export function loadTexts(l: Locale): Promise<void> {
  if (knows(l)) return Promise.resolve();
  const running = waiting.get(l);
  if (running) return running;
  const wait = new Promise<void>((done, fail) => {
    const ready = () => { const texts = (globalThis as { pmText?: Partial<Record<Locale, Texts>> }).pmText?.[l]; if (texts) learn(l, texts); return Boolean(texts); };
    if (ready()) { done(); return; }
    const tag = document.createElement('script');
    tag.src = textsUrl(l); tag.async = true;
    tag.addEventListener('load', () => (ready() ? done() : fail(new Error('NO_TEXTS'))));
    tag.addEventListener('error', () => { tag.remove(); waiting.delete(l); fail(new Error('NETWORK')); });
    document.head.append(tag);
  });
  waiting.set(l, wait);
  return wait;
}

const patient = new Map<Locale, Promise<void>>();
/** For the first page: it cannot wake up without its texts, so it asks again, less and less often. */
export function untilTexts(l: Locale): Promise<void> {
  const again = async (pause: number): Promise<void> => { try { await loadTexts(l); } catch { await new Promise((r) => { setTimeout(r, pause); }); await again(Math.min(pause * 2, 15_000)); } };
  let wait = patient.get(l);
  if (!wait) { wait = again(1000); patient.set(l, wait); }
  return wait;
}
