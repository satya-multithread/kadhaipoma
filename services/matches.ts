import type { InterestQuota, SentInterest } from '@/types/domain';
import { USE_MOCKS, delay } from './config';
import * as sb from './sb/social';
import { db, newId } from './mocks/db';
import { MATCH_POOL } from './mocks/matches';
import { canDecideFor } from './permissions';
import { hasFullDetails } from './profiles';

/**
 * Interests sent from the matches feed (source = discover). Accepting, declining and the chats that open on
 * acceptance come in Phase 3. Phase 5: the `send_interest` RPC enforces `can_decide_for`, the weekly limit and
 * the required reason on the server.
 */

/** At most this many interests per profile in any 7 days, so nobody can spam families. */
export const WEEKLY_INTEREST_LIMIT = 20;
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/** The quick answers to "Why are you interested?". The other family sees the one picked. */
export const INTEREST_REASONS = [
  'Our horoscopes match well',
  'Similar family background and values',
  'Education and career suit each other',
  'Same community and traditions',
  'Lives in a city that works for us',
  'We share interests and outlook',
] as const;

export const NOTE_MAX = 200;

/** One or more of INTEREST_REASONS, each once, in the order picked (the RPC checks the same). */
function cleanReasons(picked: string[]): string[] {
  const reasons = [...new Set(picked)];
  if (reasons.length === 0 || reasons.some((r) => !(INTEREST_REASONS as readonly string[]).includes(r))) {
    throw new Error('Pick why you’d like to talk.');
  }
  return reasons;
}
/** The note in their own words is required: a real sentence, not a word or two (founder's call). */
export const NOTE_MIN = 25;

export async function listSentInterests(profileId: string): Promise<SentInterest[]> {
  if (!USE_MOCKS) return sb.listSentInterests(profileId);
  await delay(100);
  return db.sentInterests.filter((i) => i.fromProfileId === profileId);
}

/**
 * Invites other families sent to this profile ("would like to talk"), newest first, including the ones this
 * profile answered "Not now" (they stay in its own Invites tab; the sender's bell never announces a decline).
 */
export async function listReceivedInterests(profileId: string): Promise<SentInterest[]> {
  if (!USE_MOCKS) return sb.listReceivedInterests(profileId);
  await delay(100);
  return db.sentInterests
    .filter((i) => i.toProfileId === profileId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/**
 * Accept ("Accept") or decline ("Not now") an invite this profile received. Same rule as sending: if the
 * candidate is on the app only they answer, otherwise the family. Accepting never needs a photo (CLAUDE.md).
 * Phase 5: the `respond_to_interest` RPC checks the same on the server.
 */
export async function respondToInterest(
  userId: string,
  profileId: string,
  interestId: string,
  accept: boolean,
): Promise<SentInterest> {
  if (!USE_MOCKS) return sb.respondToInterest(profileId, interestId, accept);
  await delay(250);
  const profile = db.profiles.get(profileId);
  if (!profile) throw new Error('Profile not found');
  const right = canDecideFor(userId, { profile, links: db.familyLinks.filter((l) => l.profileId === profileId) });
  if (!right.allowed) throw new Error(right.reason);
  const interest = db.sentInterests.find((i) => i.id === interestId && i.toProfileId === profileId);
  if (!interest) throw new Error('This invite isn’t available any more.');
  if (interest.status !== 'pending') return interest;
  interest.status = accept ? 'accepted' : 'declined';
  interest.respondedAt = new Date().toISOString();
  return { ...interest };
}

/** The accepted invite between two profiles, either way round (null if none). */
export function acceptedBetween(a: string, b: string): SentInterest | null {
  return (
    db.sentInterests.find(
      (i) =>
        i.status === 'accepted' &&
        ((i.fromProfileId === a && i.toProfileId === b) || (i.fromProfileId === b && i.toProfileId === a)),
    ) ?? null
  );
}

/** Display name of any profile, ours or another family's (mock: seed personas and the match pool). */
export async function profileName(profileId: string): Promise<string> {
  if (!USE_MOCKS) return (await sb.profileNames([profileId])).get(profileId)?.full_name ?? 'A family';
  return mockProfileName(profileId);
}

/** Mock mode only: the name from the in-memory data. */
export function mockProfileName(profileId: string): string {
  return db.profiles.get(profileId)?.fullName ?? MATCH_POOL.find((p) => p.id === profileId)?.name ?? 'A family';
}

/** Whether an invite between two profiles (either way) was accepted. */
export async function isAcceptedBetween(a: string, b: string): Promise<boolean> {
  if (!USE_MOCKS) return sb.acceptedBetween(a, b);
  return !!acceptedBetween(a, b);
}

/** Whether this profile's bride/groom is verified (the tick in the bell list). */
export function isVerified(profileId: string): boolean {
  return !!(db.profiles.get(profileId)?.verifiedAt ?? MATCH_POOL.find((p) => p.id === profileId)?.verifiedAt);
}

export async function getInterestQuota(profileId: string): Promise<InterestQuota> {
  if (!USE_MOCKS) {
    const used = await sb.sentThisWeek(profileId);
    return { limit: WEEKLY_INTEREST_LIMIT, used, remaining: Math.max(0, WEEKLY_INTEREST_LIMIT - used) };
  }
  await delay(100);
  return quotaFor(profileId);
}

interface SendInterestInput {
  /** One or more of INTEREST_REASONS. */
  reasons: string[];
  /** In the sender's own words, NOTE_MIN to NOTE_MAX characters. */
  note: string;
}

export async function sendInterest(
  userId: string,
  fromProfileId: string,
  toProfileId: string,
  input: SendInterestInput,
): Promise<SentInterest> {
  if (!USE_MOCKS) {
    const reasons = cleanReasons(input.reasons);
    const text = input.note.trim();
    if (text.length < NOTE_MIN) throw new Error(`Write a line in your own words (at least ${NOTE_MIN} characters).`);
    if (text.length > NOTE_MAX) throw new Error(`Keep the note under ${NOTE_MAX} characters.`);
    return sb.sendInterest(fromProfileId, toProfileId, reasons, text);
  }
  await delay(300);
  const profile = db.profiles.get(fromProfileId);
  if (!profile) throw new Error('Profile not found');
  const right = canDecideFor(userId, { profile, links: db.familyLinks.filter((l) => l.profileId === fromProfileId) });
  if (!right.allowed) throw new Error(right.reason);
  if (!hasFullDetails(profile)) throw new Error('Finish the profile first, so the other family knows the basics.');

  const existing = db.sentInterests.find((i) => i.fromProfileId === fromProfileId && i.toProfileId === toProfileId);
  if (existing) return existing;

  const reasons = cleanReasons(input.reasons);
  const note = input.note.trim();
  if (note.length < NOTE_MIN) throw new Error(`Write a line in your own words (at least ${NOTE_MIN} characters).`);
  if (note.length > NOTE_MAX) throw new Error(`Keep the note under ${NOTE_MAX} characters.`);
  if (quotaFor(fromProfileId).remaining <= 0) {
    throw new Error(`You’ve sent ${WEEKLY_INTEREST_LIMIT} invites this week. You can send more in a few days.`);
  }

  const interest: SentInterest = {
    id: newId('int'),
    fromProfileId,
    toProfileId,
    sentBy: userId,
    status: 'pending',
    reasons,
    note: note || undefined,
    createdAt: new Date().toISOString(),
  };
  db.sentInterests.push(interest);
  return interest;
}

function quotaFor(profileId: string): InterestQuota {
  const since = Date.now() - WEEK_MS;
  const used = db.sentInterests.filter(
    (i) => i.fromProfileId === profileId && new Date(i.createdAt).getTime() >= since,
  ).length;
  return { limit: WEEKLY_INTEREST_LIMIT, used, remaining: Math.max(0, WEEKLY_INTEREST_LIMIT - used) };
}
