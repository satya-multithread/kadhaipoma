import type { InterestQuota, SentInterest } from '@/types/domain';
import { delay } from './config';
import { db, newId } from './mocks/db';
import { canDecideFor } from './permissions';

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
/** The note in their own words is required: a real sentence, not a word or two (founder's call). */
export const NOTE_MIN = 25;

export async function listSentInterests(profileId: string): Promise<SentInterest[]> {
  await delay(100);
  return db.sentInterests.filter((i) => i.fromProfileId === profileId);
}

export async function getInterestQuota(profileId: string): Promise<InterestQuota> {
  await delay(100);
  return quotaFor(profileId);
}

interface SendInterestInput {
  reason: string;
  /** In the sender's own words, NOTE_MIN to NOTE_MAX characters. */
  note: string;
}

export async function sendInterest(
  userId: string,
  fromProfileId: string,
  toProfileId: string,
  input: SendInterestInput,
): Promise<SentInterest> {
  await delay(300);
  const profile = db.profiles.get(fromProfileId);
  if (!profile) throw new Error('Profile not found');
  const right = canDecideFor(userId, { profile, links: db.familyLinks.filter((l) => l.profileId === fromProfileId) });
  if (!right.allowed) throw new Error(right.reason);

  const existing = db.sentInterests.find((i) => i.fromProfileId === fromProfileId && i.toProfileId === toProfileId);
  if (existing) return existing;

  if (!(INTEREST_REASONS as readonly string[]).includes(input.reason)) throw new Error('Pick why you’re interested.');
  const note = input.note.trim();
  if (note.length < NOTE_MIN) throw new Error(`Write a line in your own words (at least ${NOTE_MIN} characters).`);
  if (note.length > NOTE_MAX) throw new Error(`Keep the note under ${NOTE_MAX} characters.`);
  if (quotaFor(fromProfileId).remaining <= 0) {
    throw new Error(`You’ve sent ${WEEKLY_INTEREST_LIMIT} interests this week. You can send more in a few days.`);
  }

  const interest: SentInterest = {
    id: newId('int'),
    fromProfileId,
    toProfileId,
    sentBy: userId,
    status: 'pending',
    reason: input.reason,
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
