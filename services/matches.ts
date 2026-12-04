import type { SentInterest } from '@/types/domain';
import { delay } from './config';
import { db, newId } from './mocks/db';
import { canDecideFor } from './permissions';

/**
 * Interests sent from the matches feed (source = discover). Accepting, declining and the chats that open on
 * acceptance come in Phase 3. Phase 5: the `send_interest` RPC enforces `can_decide_for` on the server.
 */

export async function listSentInterests(profileId: string): Promise<SentInterest[]> {
  await delay(100);
  return db.sentInterests.filter((i) => i.fromProfileId === profileId);
}

export async function sendInterest(userId: string, fromProfileId: string, toProfileId: string): Promise<SentInterest> {
  await delay(300);
  const profile = db.profiles.get(fromProfileId);
  if (!profile) throw new Error('Profile not found');
  const right = canDecideFor(userId, { profile, links: db.familyLinks.filter((l) => l.profileId === fromProfileId) });
  if (!right.allowed) throw new Error(right.reason);

  const existing = db.sentInterests.find((i) => i.fromProfileId === fromProfileId && i.toProfileId === toProfileId);
  if (existing) return existing;
  const interest: SentInterest = {
    id: newId('int'),
    fromProfileId,
    toProfileId,
    sentBy: userId,
    status: 'pending',
    createdAt: new Date().toISOString(),
  };
  db.sentInterests.push(interest);
  return interest;
}
