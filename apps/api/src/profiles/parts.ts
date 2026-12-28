import type { CertificateView, EndorsementView, ExperienceView } from '@pointme/shared';
import { DataSource, In, IsNull } from 'typeorm';
import { Certificate, Endorsement, Experience, WorkerProfile } from '../db/entities.js';

const experienceView = (e: Experience): ExperienceView => ({ id: e.id, title: e.title, employer: e.employer, from: e.fromMonth, to: e.toMonth, description: e.description });
export const certificateView = (c: Certificate): CertificateView => ({ id: c.id, name: c.name, school: c.school, year: c.year, checked: Boolean(c.checkedAt) });

export interface ProfileParts { about: string; talents: string[]; experience: ExperienceView[]; certificates: CertificateView[]; endorsements: EndorsementView[] }

/** Newest first, with the present job on top. `mine` also returns what still waits or is hidden. */
export async function partsOf(db: DataSource, userId: string, mine = false): Promise<ProfileParts> {
  const [w, experience, certificates, endorsements] = await Promise.all([
    db.getRepository(WorkerProfile).findOneBy({ userId }),
    db.getRepository(Experience).find({ where: { userId } }),
    db.getRepository(Certificate).find({ where: { userId }, order: { year: 'DESC', createdAt: 'ASC' } }),
    db.getRepository(Endorsement).find({ where: { workerId: userId, status: mine ? In(['waiting', 'shown', 'hidden']) : 'shown', author: { suspendedAt: IsNull(), deletedAt: IsNull() } }, relations: { author: true }, order: { createdAt: 'DESC' }, take: 50 }),
  ]);
  const hired = new Set(endorsements.length ? (await db.query(`SELECT DISTINCT "clientId" AS id FROM jobs WHERE "workerId" = $1 AND status = 'completed' AND "clientId" = ANY($2)`, [userId, endorsements.map((e) => e.authorId)]) as Array<{ id: string }>).map((r) => r.id) : []);
  return {
    about: w?.about ?? '', talents: w?.talents ?? [],
    experience: experience.toSorted((a, b) => (b.toMonth ?? '9999').localeCompare(a.toMonth ?? '9999') || b.fromMonth.localeCompare(a.fromMonth)).map(experienceView),
    certificates: certificates.map(certificateView),
    endorsements: endorsements.map((e) => ({ id: e.id, name: e.author.name, relation: e.relation, skills: e.skills, note: e.note, hired: hired.has(e.authorId), createdAt: e.createdAt.toISOString(), status: e.status })),
  };
}
