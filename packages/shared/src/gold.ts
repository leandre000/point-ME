import { getCategory, type CategoryId } from './catalog.js';
import { hasDanger } from './domain.js';

/** What a month of Gold is before the super admin decides otherwise. */
export const GOLD_RULES = { on: true, price: 10_000 } as const;
export const GOLD_DAYS = 30;
/** Gold members hear about a new job this much earlier. */
export const GOLD_MINUTES = 5;
export const GOLD_REMIND_DAYS = 3;
/** However many invites: never less than half the price. */
export const GOLD_MAX_DISCOUNT = 50;
export const goldAmount = (price: number, discount: number): number => Math.round((price * (100 - Math.min(GOLD_MAX_DISCOUNT, Math.max(0, discount)))) / 100);

/** A job that cannot wait, or that is about safety: everyone hears about it at the same moment. */
export const tellAllAtOnce = (j: { urgency: string; category: CategoryId; title: string; description: string }): boolean => j.urgency === 'now' || getCategory(j.category).needs === 'licence' || hasDanger(`${j.title} ${j.description}`);

/** Before paying: what this month costs, and exactly what the person has afterwards. Dates are the ends. */
export interface GoldView {
  on: boolean; price: number; discount: number; amount: number;
  /** Null when the person is not a member now. */ endsAt: string | null;
  /** Null for someone who does not offer services. */ planEndsAt: string | null;
  after: { endsAt: string; planEndsAt: string | null; /** Paid days of a plan that wait until Gold ends. */ daysKept: number };
}
export interface GoldRulesView { on: boolean; price: number }
export interface GoldIncomeView extends GoldRulesView { members: number; month: number; total: number }
export interface GoldMemberRow { id: string; person: { id: string; name: string }; status: 'pending' | 'paid' | 'failed'; amount: number; discount: number; provider: string; startsAt: string | null; endsAt: string | null; createdAt: string }
