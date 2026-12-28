import type { ProfileView } from './types.js';

/** What makes a profile complete, in the order that helps a worker most. */
export const STRENGTH_STEPS = ['photo', 'about', 'talents', 'experience', 'languages', 'id', 'endorsement'] as const;
export type StrengthStep = (typeof STRENGTH_STEPS)[number];

export function profileStrength(p: Pick<ProfileView, 'photo' | 'languages' | 'idVerified'> & Partial<Pick<ProfileView, 'about' | 'talents' | 'experience' | 'endorsements'>>): { percent: number; next: StrengthStep | null } {
  const has: Record<StrengthStep, boolean> = { photo: Boolean(p.photo), about: Boolean(p.about), talents: Boolean(p.talents?.length), experience: Boolean(p.experience?.length), languages: p.languages.length > 0, id: p.idVerified, endorsement: Boolean(p.endorsements?.length) };
  const done = STRENGTH_STEPS.filter((s) => has[s]).length;
  return { percent: Math.round((done / STRENGTH_STEPS.length) * 100), next: STRENGTH_STEPS.find((s) => !has[s]) ?? null };
}

const CONTACT = /[^\s@]+@[^\s@]+\.[^\s@]+|https?:\/\/\S+|\bwww\.\S+|\+?\d(?:[\s().-]?\d){8,}/gi;
/** Phone numbers, email addresses and links belong in the contact fields, where only the matched person sees them. */
export const hasContact = (text: string): boolean => text.search(CONTACT) >= 0;
/** For the public page, in case something slipped past an older version. */
export const withoutContact = (text: string): string => text.replace(CONTACT, '…');
