import type { AppNotification } from '@/types/domain';
import { USE_MOCKS, delay } from './config';
import * as sb from './sb/social';
import { db } from './mocks/db';
import { isVerified, mockProfileName as profileName } from './matches';
import { canAnswerStatusCheck } from './permissions';
import { getProfile, linksOf } from './sb/profiles';
import { isAwaitingAnswer } from './statusCheck';

/**
 * The bell: what happened to this profile's invites, newest first.
 *   - "invited": another family invited this profile to talk;
 *   - "accepted": a family accepted this profile's invite;
 *   - "still_looking": the quarterly check asks this profile's own family (not well-wishers) whether they're
 *     still looking. Tapping it opens Matches, where the card with the three answers is.
 * Declined invites are never shown: they quietly fall off (founder, 2026-12-06).
 *
 * Mock: worked out from the invites themselves, with read state per account. Phase 5: a `notifications` table
 * written by the invite RPCs (RLS: own rows only) and push notifications to the phone.
 */
export async function listNotifications(userId: string, profileId: string): Promise<AppNotification[]> {
  if (!USE_MOCKS) {
    const [items, own, links, seen] = await Promise.all([
      sb.inviteNotifications(profileId),
      getProfile(profileId),
      linksOf(profileId),
      sb.seenIds(),
    ]);
    if (own.checkAskedAt && isAwaitingAnswer(own) && canAnswerStatusCheck(userId, { profile: own, links })) {
      const id = `check-${own.checkAskedAt}`;
      items.push({ id, kind: 'still_looking', profileId, name: own.fullName, at: own.checkAskedAt, unread: !seen.has(id) });
    }
    return items.sort((a, b) => b.at.localeCompare(a.at));
  }
  await delay(100);
  const seen = db.notificationsSeen.get(userId) ?? new Set<string>();
  const items: AppNotification[] = [];
  const own = db.profiles.get(profileId);
  const links = db.familyLinks.filter((l) => l.profileId === profileId);
  if (own && own.checkAskedAt && isAwaitingAnswer(own) && canAnswerStatusCheck(userId, { profile: own, links })) {
    const id = `check-${own.checkAskedAt}`;
    items.push({ id, kind: 'still_looking', profileId, name: own.fullName, at: own.checkAskedAt, unread: !seen.has(id) });
  }
  for (const i of db.sentInterests) {
    if (i.toProfileId === profileId && i.status !== 'declined') {
      const id = `invited-${i.id}`;
      items.push({
        id,
        kind: 'invited',
        profileId: i.fromProfileId,
        name: profileName(i.fromProfileId),
        verified: isVerified(i.fromProfileId),
        at: i.createdAt,
        unread: !seen.has(id),
      });
    }
    if (i.fromProfileId === profileId && i.status === 'accepted') {
      const id = `accepted-${i.id}`;
      items.push({
        id,
        kind: 'accepted',
        profileId: i.toProfileId,
        name: profileName(i.toProfileId),
        verified: isVerified(i.toProfileId),
        at: i.respondedAt ?? i.createdAt,
        unread: !seen.has(id),
      });
    }
  }
  return items.sort((a, b) => b.at.localeCompare(a.at));
}

/** Marks these notifications as read for this account (when the bell's list is opened). */
export async function markNotificationsRead(userId: string, ids: string[]): Promise<void> {
  if (!USE_MOCKS) return sb.markNotificationsRead(ids);
  await delay(50);
  const seen = db.notificationsSeen.get(userId) ?? new Set<string>();
  ids.forEach((id) => seen.add(id));
  db.notificationsSeen.set(userId, seen);
}

/** "now", "5m", "2h", "3d" — short, like other apps. */
export function timeAgo(iso: string, now = Date.now()): string {
  const mins = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60000));
  if (mins < 1) return 'now';
  if (mins < 60) return `${mins}m`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h`;
  return `${Math.round(hours / 24)}d`;
}
