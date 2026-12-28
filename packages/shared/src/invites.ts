import type { MessageKey } from './i18n.js';

/** Start values. The super admin can change them, and nothing happens until the switch is on. */
export const INVITE_RULES = { on: false, pointsPerInvite: 100, pointsForDays: 300, freeDays: 7, monthlyLimit: 10 };
export type InviteRules = typeof INVITE_RULES;

/** How long after joining someone can still say who invited them. */
export const INVITE_CLAIM_DAYS = 7;

/** Letters and numbers that nobody mixes up when reading a code aloud. */
export const INVITE_LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const cleanCode = (typed: string): string => typed.toUpperCase().replace(/[^A-Z0-9]/g, '');
export const isInviteCode = (code: string): boolean => code.length === 8 && [...code].every((x) => INVITE_LETTERS.includes(x));

/** Thanks for bringing people. They say nothing about how well someone works, so they never stand on a profile. */
export interface InviteBadge { id: 'bronze' | 'silver' | 'gold'; from: number; label: MessageKey }
export const INVITE_BADGES: readonly InviteBadge[] = [{ id: 'bronze', from: 1, label: 'ivBronze' }, { id: 'silver', from: 5, label: 'ivSilver' }, { id: 'gold', from: 15, label: 'ivGold' }];
export const inviteBadge = (done: number): InviteBadge | null => INVITE_BADGES.filter((b) => done >= b.from).at(-1) ?? null;
export const nextInviteBadge = (done: number): InviteBadge | null => INVITE_BADGES.find((b) => done < b.from) ?? null;

/** `checking`: staff look at it first. `over`: it counts for the badge, but this month's limit of points was reached. */
export const INVITE_STATES = ['joined', 'checking', 'done', 'over', 'refused'] as const;
export type InviteState = (typeof INVITE_STATES)[number];
export const INVITE_STATE_TEXT: Record<InviteState, MessageKey> = { joined: 'ivJoined', checking: 'ivChecking', done: 'ivDone', over: 'ivOver', refused: 'ivRefused' };

export interface InviteRow { id: string; name: string; state: InviteState; points: number; joinedAt: string }
export type InvitesView = { on: false } | {
  on: true; code: string; points: number; rules: Omit<InviteRules, 'on'>; leftThisMonth: number; done: number; invites: InviteRow[];
  /** Free days this person got from points, their own or a gift. */
  days: number;
  invitedBy: string | null; canClaim: boolean; worker: boolean; plansFree: boolean;
  /** Workers this person hired. Free days can go to one of them. */
  hired: Array<{ id: string; name: string }>;
};

/** Why an invite waits for staff. */
export type InviteDoubt = 'contact' | 'circle' | 'fast' | 'repeat';
export interface StaffInviteView { id: string; inviter: { id: string; name: string }; invited: { id: string; name: string }; state: InviteState; doubt: InviteDoubt | null; points: number; joinedAt: string; decidedAt: string | null }
