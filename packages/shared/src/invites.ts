import type { MessageKey } from './i18n.js';

/** From this many invites, this much off the next month of Gold. */
export interface InviteStep { invites: number; percent: number }
/** Start values. The super admin can change them, and nothing happens until the switch is on. More invites in a month than the limit wait for staff. */
export interface InviteRules { on: boolean; monthlyLimit: number; steps: InviteStep[] }
export const INVITE_RULES: InviteRules = { on: false, monthlyLimit: 10, steps: [{ invites: 5, percent: 5 }, { invites: 10, percent: 10 }, { invites: 25, percent: 20 }, { invites: 50, percent: 30 }, { invites: 100, percent: 50 }] };
export const inviteDiscount = (steps: readonly InviteStep[], counted: number): number => steps.reduce((most, s) => (counted >= s.invites ? Math.max(most, s.percent) : most), 0);
export const nextInviteStep = (steps: readonly InviteStep[], counted: number): InviteStep | null => steps.find((s) => counted < s.invites) ?? null;

/** How long after joining someone can still say who invited them. */
export const INVITE_CLAIM_DAYS = 7;

/** Letters and numbers that nobody mixes up when reading a code aloud. */
export const INVITE_LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const cleanCode = (typed: string): string => typed.toUpperCase().replace(/[^A-Z0-9]/g, '');
export const isInviteCode = (code: string): boolean => code.length === 8 && [...code].every((x) => INVITE_LETTERS.includes(x));

/** `checking`: staff look at it first. `over`: from the time of points, over the limit of that month. It counts. */
export const INVITE_STATES = ['joined', 'checking', 'done', 'over', 'refused'] as const;
export type InviteState = (typeof INVITE_STATES)[number];
export const INVITE_STATE_TEXT: Record<InviteState, MessageKey> = { joined: 'ivJoined', checking: 'ivChecking', done: 'ivDone', over: 'ivOver', refused: 'ivRefused' };

export interface InviteRow { id: string; name: string; state: InviteState; joinedAt: string }
export type InvitesView = { on: false } | {
  on: true; code: string; /** Invites that count now: those of the last 12 months. */ counted: number; discount: number; steps: InviteStep[]; invites: InviteRow[];
  invitedBy: string | null; canClaim: boolean;
};

/** Why an invite waits for staff. */
export type InviteDoubt = 'contact' | 'circle' | 'fast' | 'repeat' | 'many';
export interface StaffInviteView { id: string; inviter: { id: string; name: string }; invited: { id: string; name: string }; state: InviteState; doubt: InviteDoubt | null; joinedAt: string; decidedAt: string | null }
