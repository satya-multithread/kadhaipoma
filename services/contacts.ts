import type { ContactDetails } from '@/types/domain';
import { contactSchema } from '@/types/schemas';
import { delay } from './config';
import { db } from './mocks/db';
import { canEditProfile, canSeeContact } from './permissions';

/**
 * Contact details (founder, 2026-12-07): who another family should call or write to, shared only after an invite
 * between the two families is accepted, in both directions. Kept apart from `profiles`, so nothing that returns a
 * profile (feed, events, preview, MatchProfile) can carry them.
 * Phase 5: a `profile_contacts` table; RLS lets people on the profile read and write their own row, and lets
 * people on another profile read it only when an accepted interest joins the two.
 */

function access(profileId: string) {
  const profile = db.profiles.get(profileId);
  if (!profile) throw new Error('Profile not found');
  return { profile, links: db.familyLinks.filter((l) => l.profileId === profileId) };
}

/** The profile's own contact details, for its candidate and family to see and edit. */
export async function getOwnContact(userId: string, profileId: string): Promise<ContactDetails | null> {
  await delay(80);
  if (!canEditProfile(userId, access(profileId))) return null;
  return db.contacts.get(profileId) ?? null;
}

/** Saves the contact details, or removes them with null. Same people as Edit details. */
export async function saveContact(userId: string, profileId: string, contact: ContactDetails | null): Promise<void> {
  await delay(200);
  const a = access(profileId);
  if (!canEditProfile(userId, a)) throw new Error('You can’t edit this profile.');
  if (contact === null) {
    db.contacts.delete(profileId);
  } else {
    const v = contactSchema.parse(contact);
    db.contacts.set(profileId, {
      personName: v.personName.trim(),
      relation: v.relation,
      phone: v.phone?.replace(/\D/g, '') || undefined,
      email: v.email?.trim() || undefined,
    });
  }
  db.profiles.set(profileId, { ...a.profile, hasContact: contact !== null });
}

/** True when an invite between the two profiles, sent by either side, has been accepted. */
function accepted(a: string, b: string): boolean {
  return db.sentInterests.some(
    (i) =>
      i.status === 'accepted' &&
      ((i.fromProfileId === a && i.toProfileId === b) || (i.fromProfileId === b && i.toProfileId === a)),
  );
}

/**
 * The other family's contact details, as the viewer (acting for `viewerProfileId`) may see them: null before an
 * invite is accepted, or when they haven't added any.
 */
export async function getSharedContact(
  userId: string,
  viewerProfileId: string,
  otherProfileId: string,
): Promise<ContactDetails | null> {
  await delay(100);
  if (!canSeeContact(userId, access(viewerProfileId), accepted(viewerProfileId, otherProfileId))) return null;
  return db.contacts.get(otherProfileId) ?? null;
}
