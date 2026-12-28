import { z } from 'zod';

/** What a person thinks of PointMe itself. It has nothing to do with the reviews of workers. */
export const RATE_ASK_DAYS = 60;
/** From here down the person gets the way to support first. */
export const RATE_LOW = 2;
export const appRatingSchema = z.object({ stars: z.number().int().min(1).max(5), comment: z.string().trim().max(500).default(''), /** May PointMe show the comment and the first name in public? */ share: z.boolean().default(false) });
export type AppRatingInput = z.infer<typeof appRatingSchema>;
/** Empty as long as the person has not rated. */
export interface AppRatingView { mine: AppRatingInput | null }
export interface PublicRatingsView { average: number; count: number; comments: Array<{ id: string; name: string; stars: number; comment: string }> }
export interface StaffRatingsView { average: number; count: number; /** The last six months, oldest first. A month without a rating is left out. */ months: Array<{ month: string; average: number; count: number }> }
export interface StaffRatingRow { id: string; name: string; stars: number; comment: string; /** The person allows it. */ share: boolean; /** Staff chose to show it. */ shown: boolean; updatedAt: string }
export const findRatingsSchema = z.object({ q: z.string().trim().max(100).default(''), sort: z.enum(['new', 'old', 'low']).default('new'), page: z.coerce.number().int().min(1).max(1000).default(1), show: z.enum(['comment', 'low', 'may', 'shown']).optional() });
export type FindRatings = z.infer<typeof findRatingsSchema>;
export const showRatingSchema = z.object({ on: z.boolean(), reason: z.string().trim().min(5).max(500) });

/** Is the second version newer than the first? "1.9.0" is older than "1.10.0". */
export function isNewer(mine: string, latest: string): boolean {
  const [a, b] = [mine, latest].map((v) => v.split('.').map(Number)) as [number[], number[]];
  for (let i = 0; i < 3; i += 1) if ((b[i] ?? 0) !== (a[i] ?? 0)) return (b[i] ?? 0) > (a[i] ?? 0);
  return false;
}
