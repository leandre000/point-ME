import { hash } from 'node:crypto';
import dataSource from './data-source.js';
import { Job, User, WorkerProfile } from './entities.js';

/** Local demo data only. Names, numbers and addresses are fictional. Refuses to run in production. */
if (process.env['NODE_ENV'] === 'production') throw new Error('Refusing to seed production.');
await dataSource.initialize();
const id = (s: string) => { const h = hash('sha256', s); return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`; };
const people = [
  { email: 'staff@pointme.test', phone: '+250780000001', name: 'Demo Admin', isAdmin: true },
  { email: 'client@pointme.test', phone: '+250780000002', name: 'Demo Client' },
  { email: 'worker@pointme.test', phone: '+250780000003', name: 'Demo Plumber', w: { headline: 'Pipes, taps and water heaters', skills: ['plumbing'], lat: -1.9365, lng: 30.1121 } },
  { email: 'worker2@pointme.test', phone: '+250780000004', name: 'Demo Electrician', w: { headline: 'Sockets, lights and wiring', skills: ['electrical', 'appliance'], lat: -1.9312, lng: 30.1188 } },
] as const;
for (const p of people) {
  const userId = id(p.phone);
  await dataSource.getRepository(User).upsert({ id: userId, loginEmail: p.email, contactPhone: p.phone, name: p.name, isAdmin: 'isAdmin' in p, locale: 'en' }, ['id']);
  if ('w' in p) await dataSource.getRepository(WorkerProfile).upsert({ userId, ...p.w, skills: [...p.w.skills], idVerifiedAt: new Date() }, ['userId']);
}
await dataSource.getRepository(Job).upsert({ id: id('job1'), clientId: id('+250780000002'), category: 'plumbing', title: 'Kitchen pipe is leaking', description: 'Water under the sink since this morning.', suggestedPrice: 8000, urgency: 'today', area: 'Kimironko', lat: -1.9378, lng: 30.1262, expiresAt: new Date(Date.now() + 12 * 3_600_000) }, ['id']);
await dataSource.destroy();
console.log('Seeded. Sign in with staff@, client@, worker@ or worker2@pointme.test; the code is printed in the API log.');
