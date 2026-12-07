import type { ContactCard, ContactDetails } from '@/types/domain';
import { contactSchema } from '@/types/schemas';
import { USE_MOCKS, delay } from './config';
import * as sb from './sb/social';
import { db } from './mocks/db';
import { MATCH_POOL } from './mocks/matches';
import { canEditProfile, canSeeContact } from './permissions';

/**
 * Contact details (founder, 2026-12-07): a parent's or guardian's name, work and mobile number, never the
 * bride/groom's own and never an email. Before acceptance others see the relation, name and work (whichever are
 * known) and the masked number. Other families see it on the profile with the number masked to its last two digits, and
 * in full (tap to call) once an invite between the two families is accepted, in either direction. Kept apart from
 * `profiles`, so nothing that returns a profile (feed, events, preview, MatchProfile) can carry it.
 * Phase 5: a `profile_contacts` table that only people on the profile can read and write, and a
 * `contact_card(viewer, other)` RPC that returns the masked form, or the full number when an accepted interest
 * joins the two. Masking happens on the server, so the full number never reaches a phone that may not see it.
 */

function access(profileId: string) {
  const profile = db.profiles.get(profileId);
  if (!profile) throw new Error('Profile not found');
  return { profile, links: db.familyLinks.filter((l) => l.profileId === profileId) };
}

/** The profile's own contact details, for its candidate and family to see and edit. */
export async function getOwnContact(userId: string, profileId: string): Promise<ContactDetails | null> {
  if (!USE_MOCKS) return sb.getOwnContact(profileId);
  await delay(80);
  if (!canEditProfile(userId, access(profileId))) return null;
  return db.contacts.get(profileId) ?? null;
}

/** Saves the contact details, or removes them with null. Same people as Edit details. */
export async function saveContact(userId: string, profileId: string, contact: ContactDetails | null): Promise<void> {
  if (!USE_MOCKS) {
    if (contact === null) return sb.saveContact(profileId, null);
    const v = contactSchema.parse({ ...contact, phone: contact.phone.replace(/\D/g, '').slice(-10) });
    return sb.saveContact(profileId, { personName: v.personName.trim(), relation: v.relation, phone: v.phone, work: v.work?.trim() || undefined });
  }
  await delay(200);
  const a = access(profileId);
  if (!canEditProfile(userId, a)) throw new Error('You can’t edit this profile.');
  if (contact === null) {
    db.contacts.delete(profileId);
  } else {
    const v = contactSchema.parse({ ...contact, phone: contact.phone.replace(/\D/g, '').slice(-10) });
    db.contacts.set(profileId, {
      personName: v.personName.trim(),
      relation: v.relation,
      phone: v.phone,
      work: v.work?.trim() || undefined,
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

/** The father's or mother's occupation from the family details, when the contact doesn't give their work. */
function parentWork(profileId: string, c: ContactDetails): string | undefined {
  const fd = db.profiles.get(profileId)?.familyDetails ?? MATCH_POOL.find((p) => p.id === profileId)?.familyDetails;
  if (c.relation === 'father') return fd?.fatherOccupation;
  if (c.relation === 'mother') return fd?.motherOccupation;
  return undefined;
}

/** "+91 ***** ***21": every digit but the last two hidden. */
export function maskPhone(phone: string): string {
  const d = phone.replace(/\D/g, '');
  return `+91 ***** ***${d.slice(-2)}`;
}

function fullPhone(phone: string): string {
  return `+91 ${phone.slice(0, 5)} ${phone.slice(5)}`;
}

/**
 * The other family's contact on their profile, as the viewer (acting for `viewerProfileId`) may see it: the
 * parent's name and relation with the number masked, or in full once an invite between the two is accepted.
 * null when they haven't added one. The full number is only ever put in the result after the accepted check.
 */
export async function getContactCard(
  userId: string,
  viewerProfileId: string,
  otherProfileId: string,
): Promise<ContactCard | null> {
  if (!USE_MOCKS) return sb.getContactCard(viewerProfileId, otherProfileId);
  await delay(100);
  const c = db.contacts.get(otherProfileId);
  if (!c) return null;
  const base = { personName: c.personName, relation: c.relation, work: c.work ?? parentWork(otherProfileId, c) };
  if (canSeeContact(userId, access(viewerProfileId), accepted(viewerProfileId, otherProfileId))) {
    return { ...base, phoneText: fullPhone(c.phone), revealed: true, dial: `+91${c.phone}` };
  }
  return { ...base, phoneText: maskPhone(c.phone), revealed: false };
}
