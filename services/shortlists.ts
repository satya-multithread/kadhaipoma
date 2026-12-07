import { USE_MOCKS, delay } from './config';
import * as sb from './sb/social';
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
  if (!USE_MOCKS) return sb.listShortlist(profileId);
  await delay(100);
  return [...(db.shortlists.get(profileId) ?? [])];
}

/** Adds or removes a match. Returns the new list. */
export async function toggleShortlist(userId: string, profileId: string, matchId: string): Promise<string[]> {
  if (!USE_MOCKS) return sb.toggleShortlist(profileId, matchId);
  await delay(150);
  if (!canShortlist(userId, access(profileId))) throw new Error('You can’t shortlist for this profile.');
  const current = db.shortlists.get(profileId) ?? [];
  const next = current.includes(matchId) ? current.filter((id) => id !== matchId) : [matchId, ...current];
  db.shortlists.set(profileId, next);
  if (!next.includes(matchId)) db.suggestions.get(profileId)?.delete(matchId); // un-hearting drops the suggestion
  return [...next];
}

/**
 * A parent or well-wisher suggests a match to the one who sends invites: it goes into the shared Favourites with
 * "Suggested by Amma". Same people as the shortlist. Phase 5: a `suggested_by` column on `shortlists`.
 */
export async function suggestMatch(userId: string, profileId: string, matchId: string): Promise<string[]> {
  if (!USE_MOCKS) return sb.suggestMatch(profileId, matchId);
  await delay(150);
  if (!canShortlist(userId, access(profileId))) throw new Error('You can’t shortlist for this profile.');
  const current = db.shortlists.get(profileId) ?? [];
  const next = current.includes(matchId) ? current : [matchId, ...current];
  db.shortlists.set(profileId, next);
  const map = db.suggestions.get(profileId) ?? new Map<string, string>();
  map.set(matchId, userId);
  db.suggestions.set(profileId, map);
  return [...next];
}

/** Who suggested each match: "Amma" or "Appa" for a parent, otherwise their first name. */
export async function listSuggestions(profileId: string): Promise<Record<string, string>> {
  if (!USE_MOCKS) return sb.listSuggestions(profileId);
  await delay(80);
  const out: Record<string, string> = {};
  for (const [matchId, by] of db.suggestions.get(profileId) ?? []) {
    const link = db.familyLinks.find((l) => l.profileId === profileId && l.guardianUserId === by);
    out[matchId] =
      link?.relationship === 'mother'
        ? 'Amma'
        : link?.relationship === 'father'
          ? 'Appa'
          : (db.accounts.get(by)?.fullName.split(' ')[0] ?? 'Family');
  }
  return out;
}
