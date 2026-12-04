import { delay } from './config';
import { db } from './mocks/db';
import { canShortlist } from './permissions';

/**
 * The shortlist is shared by everyone on a profile: the bride/groom and their linked family see the same list.
 * Phase 5: the `shortlists` table, with RLS limiting rows to people on the profile.
 */

function access(profileId: string) {
  const profile = db.profiles.get(profileId);
  if (!profile) throw new Error('Profile not found');
  return { profile, links: db.familyLinks.filter((l) => l.profileId === profileId) };
}

export async function listShortlist(profileId: string): Promise<string[]> {
  await delay(100);
  return [...(db.shortlists.get(profileId) ?? [])];
}

/** Adds or removes a match. Returns the new list. */
export async function toggleShortlist(userId: string, profileId: string, matchId: string): Promise<string[]> {
  await delay(150);
  if (!canShortlist(userId, access(profileId))) throw new Error('You can’t shortlist for this profile.');
  const current = db.shortlists.get(profileId) ?? [];
  const next = current.includes(matchId) ? current.filter((id) => id !== matchId) : [matchId, ...current];
  db.shortlists.set(profileId, next);
  return [...next];
}
