import { api } from './api';

interface Paid { status: string; endsAt: string | null }
/** Asks every four seconds, for two minutes, what the person decided on their phone. Still "pending" after that: the server goes on asking. */
export async function answerOf(path: string): Promise<Paid> {
  for (let i = 0; i < 30; i++) {
    const c = await api<Paid>('POST', path);
    if (c.status !== 'pending') return c;
    await new Promise((r) => { setTimeout(r, 4000); });
  }
  return { status: 'pending', endsAt: null };
}
