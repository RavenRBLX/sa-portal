import { zite } from 'zitejs/db';
import { ZiteError } from 'zitejs/start';

export const ROLES = ['Student', 'Journalist', 'Liaison', 'Administrator', 'Association President'] as const;
export type Role = (typeof ROLES)[number];

export const RANK: Record<string, number> = {
  Student: 0,
  Journalist: 1,
  Liaison: 1,
  Administrator: 2,
  'Association President': 3,
};

export function ageFrom(birthdate: string, now = new Date()) {
  const [y, m, d] = birthdate.slice(0, 10).split('-').map(Number);
  let age = now.getUTCFullYear() - y;
  const mm = now.getUTCMonth() + 1;
  if (mm < m || (mm === m && now.getUTCDate() < d)) age--;
  return age;
}

export async function findProfile(userId: string) {
  return zite.profiles.findOne({ filters: { account: userId } });
}

/** The caller's profile, refusing banned users and anyone without a profile. */
export async function requireProfile(userId: string, minRank = 0) {
  const p = await findProfile(userId);
  if (!p) throw new ZiteError('FORBIDDEN', 'Finish setting up your profile first.');
  if (p.banned) throw new ZiteError('FORBIDDEN', 'Your account is banned.');
  if ((RANK[p.role ?? 'Student'] ?? 0) < minRank) throw new ZiteError('FORBIDDEN', "Your role can't do that.");
  return p;
}

export const toProfileView = (p: Awaited<ReturnType<typeof findProfile>> & {}) => ({
  id: p.id,
  username: p.username ?? '',
  firstName: p.firstName ?? '',
  lastName: p.lastName ?? '',
  birthdate: p.birthdate ?? '',
  role: (p.role ?? 'Student') as string,
  banned: Boolean(p.banned),
  banReason: p.banReason ?? '',
});
