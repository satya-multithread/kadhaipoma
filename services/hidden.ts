import type { HiddenProfile } from '@/types/domain';
import { USE_MOCKS, delay } from './config';
import * as sb from './sb/social';
import { db } from './mocks/db';
import { MATCH_POOL } from './mocks/matches';

/**
 * "Don't show" (founder, 2026-12-07): a person hides a profile they don't want to see again, so it stops taking
 * their time. It is only a viewing choice, and it belongs to the person, not the profile: a parent hiding someone
 * doesn't hide them from the bride/groom, and the other way round. Anyone may do it for themselves, well-wishers
 * included. It changes nothing else: invites from a hidden profile still arrive as usual (to be answered there),
 * and invites already sent stay as they are. Undo or "Show again" brings the profile back.
 * Screens leave hidden profiles out of Matches, Favourites and Kalyana Virunthu (state/shortlist.tsx `hidden`).
 * Phase 5: a `hidden_profiles` table keyed by user (user_id, hidden_profile_id, created_at), RLS own rows only;
 * the feed and attendee RPCs skip the caller's hidden ids.
 */

function nameOf(id: string): string {
  return db.profiles.get(id)?.fullName ?? MATCH_POOL.find((p) => p.id === id)?.name ?? 'A family';
}

export async function hideProfile(userId: string, otherId: string): Promise<void> {
  if (!USE_MOCKS) return sb.hideProfile(otherId);
  await delay(120);
  const map = db.hidden.get(userId) ?? new Map<string, string>();
  if (!map.has(otherId)) map.set(otherId, new Date().toISOString());
  db.hidden.set(userId, map);
}

export async function unhideProfile(userId: string, otherId: string): Promise<void> {
  if (!USE_MOCKS) return sb.unhideProfile(otherId);
  await delay(120);
  db.hidden.get(userId)?.delete(otherId);
}

/** The profiles this person hid, newest first (Settings → Hidden profiles). */
export async function listHidden(userId: string): Promise<HiddenProfile[]> {
  if (!USE_MOCKS) return sb.listHidden();
  await delay(80);
  return [...(db.hidden.get(userId) ?? new Map<string, string>()).entries()]
    .map(([id, at]) => ({ id, name: nameOf(id), hiddenAt: at }))
    .sort((x, y) => y.hiddenAt.localeCompare(x.hiddenAt));
}
