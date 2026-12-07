import type { ConversationMessage } from '@/types/domain';
import { USE_MOCKS, delay } from './config';
import * as sb from './sb/social';
import { getProfile, linksOf } from './sb/profiles';
import { db, newId } from './mocks/db';
import { acceptedBetween } from './matches';
import { canChat } from './permissions';

/**
 * The conversation between two families, once an invite between them is accepted. It is reached only from the
 * other family's profile (there is no chat inbox or chat tab), so the app can't be used like a messenger with
 * many people at once (founder, 2026-12-06). Text only.
 *
 * Phase 5: a `conversation_messages` table keyed by the accepted interest; RLS lets only members of the two
 * profiles (not friends/well-wishers) read and write, and only while the invite stays accepted.
 */

export const MESSAGE_MAX = 1000;

const pairKey = (a: string, b: string) => [a, b].sort().join('|');

function access(profileId: string) {
  const profile = db.profiles.get(profileId);
  if (!profile) throw new Error('Profile not found');
  return { profile, links: db.familyLinks.filter((l) => l.profileId === profileId) };
}

/** True when the invite is accepted and this user may talk for `myProfileId`. */
export async function canTalk(userId: string, myProfileId: string, otherProfileId: string): Promise<boolean> {
  if (!USE_MOCKS) {
    const [open, profile, links] = await Promise.all([
      sb.acceptedBetween(myProfileId, otherProfileId),
      getProfile(myProfileId),
      linksOf(myProfileId),
    ]);
    return open && canChat(userId, { profile, links });
  }
  await delay(50);
  return !!acceptedBetween(myProfileId, otherProfileId) && canChat(userId, access(myProfileId));
}

export async function listMessages(
  userId: string,
  myProfileId: string,
  otherProfileId: string,
): Promise<ConversationMessage[]> {
  if (!USE_MOCKS) {
    if (!(await canTalk(userId, myProfileId, otherProfileId))) {
      throw new Error('The conversation opens once an invite is accepted.');
    }
    return sb.listMessages(myProfileId, otherProfileId);
  }
  await delay(120);
  if (!acceptedBetween(myProfileId, otherProfileId)) throw new Error('The conversation opens once an invite is accepted.');
  if (!canChat(userId, access(myProfileId))) throw new Error('Only the family can see this conversation.');
  const key = pairKey(myProfileId, otherProfileId);
  return db.conversationMessages
    .filter((m) => m.pairKey === key)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export async function sendMessage(
  userId: string,
  myProfileId: string,
  otherProfileId: string,
  text: string,
): Promise<ConversationMessage> {
  await delay(150);
  const clean = text.trim();
  if (!clean) throw new Error('Type a message first.');
  if (clean.length > MESSAGE_MAX) throw new Error(`Keep it under ${MESSAGE_MAX} characters.`);
  if (!USE_MOCKS) return sb.sendMessage(myProfileId, otherProfileId, clean);
  if (!acceptedBetween(myProfileId, otherProfileId)) throw new Error('The conversation opens once an invite is accepted.');
  const a = access(myProfileId);
  if (!canChat(userId, a)) throw new Error('Only the family can write here.');

  const link = a.links.find((l) => l.guardianUserId === userId && l.status === 'active');
  const isCandidate = a.profile.candidateUserId === userId;
  const account = db.accounts.get(userId);
  const message: ConversationMessage = {
    id: newId('msg'),
    pairKey: pairKey(myProfileId, otherProfileId),
    fromProfileId: myProfileId,
    authorUserId: userId,
    authorName: (account?.fullName ?? 'Family').split(' ')[0],
    authorLabel: isCandidate
      ? a.profile.gender === 'female'
        ? 'Bride'
        : 'Groom'
      : (link?.relationshipLabel ?? link?.relationship ?? 'Family'),
    text: clean,
    createdAt: new Date().toISOString(),
  };
  db.conversationMessages.push(message);
  return message;
}
