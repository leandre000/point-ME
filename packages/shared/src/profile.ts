import type { ProfileView } from './types.js';

/** What makes a profile complete, in the order that helps a worker most. */
export const STRENGTH_STEPS = ['photo', 'about', 'talents', 'experience', 'languages', 'id', 'endorsement'] as const;
export type StrengthStep = (typeof STRENGTH_STEPS)[number];

export function profileStrength(p: Pick<ProfileView, 'photo' | 'languages' | 'idVerified'> & Partial<Pick<ProfileView, 'about' | 'talents' | 'experience' | 'endorsements'>>): { percent: number; next: StrengthStep | null } {
  const has: Record<StrengthStep, boolean> = { photo: Boolean(p.photo), about: Boolean(p.about), talents: Boolean(p.talents?.length), experience: Boolean(p.experience?.length), languages: p.languages.length > 0, id: p.idVerified, endorsement: Boolean(p.endorsements?.length) };
  const done = STRENGTH_STEPS.filter((s) => has[s]).length;
  return { percent: Math.round((done / STRENGTH_STEPS.length) * 100), next: STRENGTH_STEPS.find((s) => !has[s]) ?? null };
}

const CONTACT = /https?:\/\/\S+|\bwww\.\S+|\+?\d(?:[\s().-]?\d){8,}/gi;
/** An email address. Read word by word, because one pattern for the whole text becomes very slow on a long text without spaces. */
const isEmail = (word: string): boolean => word.split('@').some((part, i, all) => { const dot = part.indexOf('.', 1); return i > 0 && all[i - 1] !== '' && dot > 0 && dot < part.length - 1; });
/** Phone numbers, email addresses and links belong in the contact fields, where only the matched person sees them. */
export const hasContact = (text: string): boolean => text.search(CONTACT) >= 0 || text.split(/\s/).some(isEmail);
/** For the public page, in case something slipped past an older version. */
export const withoutContact = (text: string): string => text.replace(/\S+/g, (word) => (isEmail(word) ? '…' : word)).replace(CONTACT, '…');
