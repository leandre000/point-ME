/** What someone may do. Each role may do everything the one before it may. */
export const ROLES = ['member', 'support', 'admin', 'super'] as const;
export type Role = (typeof ROLES)[number];
/** The super admin is only ever named by a server setting, so nobody can give that role to another person. */
export const GIVEN_ROLES = ['member', 'support', 'admin'] as const;
export const ROLE_NAMES: Record<Role, string> = { member: 'Member', support: 'Support', admin: 'Admin', super: 'Super admin' };
/** Staff accounts only do staff work. */
export const isStaff = (me: { role?: Role } | null | undefined): boolean => Boolean(me?.role && me.role !== 'member');
export const atLeast = (role: Role, needed: Role): boolean => ROLES.indexOf(role) >= ROLES.indexOf(needed);
/** How long after signing in someone may still do something dangerous. */
export const RECENT_SIGN_IN_MINUTES = 30;
