import type { Account, FamilyInvite, FamilyLink, InviteFor, InviteRelation, PendingInvite, Relationship, SignInMethod } from '@/types/domain';
import { type JoinFamily, emailSchema, joinFamilySchema, phoneSchema } from '@/types/schemas';
import { toIdentifier } from './auth';
import { USE_MOCKS, delay } from './config';
import * as sb from './sb/family';
import { db, newId } from './mocks/db';
import { canInvite, isOnProfile } from './permissions';

/**
 * Inviting family members and well-wishers to a profile by phone or email.
 * They join by signing in with that number or email, and answer only three things: their name, who they are to
 * the bride/groom, and a short paragraph about them.
 *
 * Mock: no SMS or email is actually sent. Phase 5: an Edge Function sends the invite (SMS via the chosen
 * provider, email via Supabase), and an `accept_family_invite` RPC creates the account and the link.
 */

export const INVITE_RELATIONS: { value: InviteRelation; label: string }[] = [
  { value: 'father', label: 'Father' },
  { value: 'mother', label: 'Mother' },
  { value: 'brother', label: 'Brother' },
  { value: 'sister', label: 'Sister' },
  { value: 'grandparent', label: 'Grandparent' },
  { value: 'uncle_aunt', label: 'Uncle / Aunt' },
  { value: 'cousin', label: 'Cousin' },
  { value: 'friend', label: 'Friend / well-wisher' },
];

/** The five choices when sending an invite. The person joining can still be more precise (e.g. brother, aunt). */
export const INVITE_FOR: { value: InviteFor; label: string }[] = [
  { value: 'candidate', label: 'The bride/groom' },
  { value: 'father', label: 'Father' },
  { value: 'mother', label: 'Mother' },
  { value: 'sibling', label: 'Brother / Sister' },
  { value: 'relative', label: 'Relative' },
  { value: 'friend', label: 'Friend / well-wisher' },
];

/** What the join screen starts with for an invite: only where the choice is unambiguous. */
export function joinRelationFor(invitedAs: InviteFor): InviteRelation | null {
  return invitedAs === 'father' || invitedAs === 'mother' || invitedAs === 'friend' ? invitedAs : null;
}

/** The detailed choices that fit an invite, so a "Relative" isn't offered Father or Mother. */
export function joinRelationsFor(invitedAs: InviteFor): { value: InviteRelation; label: string }[] {
  const fits: Record<InviteFor, InviteRelation[]> = {
    candidate: [],
    father: ['father'],
    mother: ['mother'],
    sibling: ['brother', 'sister'],
    relative: ['grandparent', 'uncle_aunt', 'cousin'],
    friend: ['friend'],
  };
  return INVITE_RELATIONS.filter((r) => fits[invitedAs].includes(r.value));
}

const TO_RELATIONSHIP: Record<InviteRelation, Relationship> = {
  father: 'father',
  mother: 'mother',
  brother: 'sibling',
  sister: 'sibling',
  grandparent: 'relative',
  uncle_aunt: 'relative',
  cousin: 'relative',
  friend: 'other',
};

function linksOf(profileId: string) {
  return db.familyLinks.filter((l) => l.profileId === profileId);
}

// ───────────── Invite codes ─────────────

/** No 0/O, 1/I/L: a code read out over the phone shouldn't be misheard. */
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const CODE_LENGTH = 6;
const CODE_DAYS = 7;

function newCode(): string {
  let code = '';
  do {
    code = Array.from({ length: CODE_LENGTH }, () => CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)]).join('');
  } while (db.familyInvites.some((i) => i.code === code));
  return code;
}

/** Codes are typed loosely: lower case, spaces and dashes are fine. */
export function normaliseCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

function isLive(i: FamilyInvite): boolean {
  return i.status === 'pending' && (!i.expiresAt || i.expiresAt > new Date().toISOString());
}

/**
 * A 6-character code someone can type when they join, for sharing on WhatsApp or reading out. Works once, for
 * 7 days. Same people and the same "who are they" choice as an invite by phone or email.
 * Phase 5: `create_invite_code` RPC (code generated on the server, unique index on `family_invites.code`).
 */
export async function createInviteCode(userId: string, profileId: string, invitedAs: InviteFor | null): Promise<FamilyInvite> {
  await delay(250);
  if (!invitedAs || !INVITE_FOR.some((r) => r.value === invitedAs)) throw new Error('Pick who they are.');
  if (!USE_MOCKS) return sb.createInvite(profileId, invitedAs, 'code');
  const profile = db.profiles.get(profileId);
  if (!profile) throw new Error('Profile not found');
  if (!canInvite(userId, { profile, links: linksOf(profileId) })) throw new Error('Friends and well-wishers can’t invite others.');
  const now = new Date();
  const invite: FamilyInvite = {
    id: newId('inv'),
    profileId,
    invitedBy: userId,
    invitedAs,
    method: 'code',
    identifier: '',
    code: newCode(),
    expiresAt: new Date(now.getTime() + CODE_DAYS * 86400_000).toISOString(),
    status: 'pending',
    createdAt: now.toISOString(),
  };
  db.familyInvites.push(invite);
  return invite;
}

/** The message shared with a code: English and Tamil, short enough for a WhatsApp preview. */
export function inviteShareMessage(code: string, profileName: string, inviterName: string, invitedBySelf: boolean): string {
  const first = profileName.split(' ')[0];
  const en = invitedBySelf
    ? `${inviterName} would like your help finding a life partner on Kadhaipoma.`
    : `${inviterName} would like your help finding a match for ${first} on Kadhaipoma.`;
  const ta = invitedBySelf
    ? `கதைப்போமா செயலியில் வாழ்க்கைத் துணையைத் தேட ${inviterName} உங்கள் உதவியை விரும்புகிறார்.`
    : `கதைப்போமா செயலியில் ${first}க்கு வரன் தேட ${inviterName} உங்கள் உதவியை விரும்புகிறார்.`;
  return [
    en,
    `Install the app, sign in, and enter this code: ${code}`,
    '',
    ta,
    `செயலியை நிறுவி, உள்நுழைந்து, இந்தக் குறியீட்டை உள்ளிடுங்கள்: ${code}`,
    '',
    `(Valid for 7 days · 7 நாட்கள் செல்லும்)`,
  ].join('\n');
}

/**
 * The open invite behind a code, for someone joining. Expired, used or cancelled codes give a clear reason.
 * Phase 5: `find_invite_by_code` RPC (security definer, rate-limited), never a table read from the app.
 */
export async function findInviteByCode(raw: string): Promise<PendingInvite> {
  await delay(250);
  const code = normaliseCode(raw);
  if (code.length !== CODE_LENGTH) throw new Error('The code has 6 letters and numbers.');
  if (!USE_MOCKS) return sb.findInviteByCode(code);
  const invite = db.familyInvites.find((i) => i.code === code);
  if (!invite) throw new Error('That code doesn’t match an invite. Check it with the person who sent it.');
  if (invite.status === 'joined') throw new Error('This code has already been used.');
  if (!isLive(invite)) throw new Error('This code has expired. Ask them to send a new one.');
  const profile = db.profiles.get(invite.profileId);
  if (!profile) throw new Error('That code doesn’t match an invite. Check it with the person who sent it.');
  return {
    invite,
    profileName: profile.fullName,
    profileGender: profile.gender,
    invitedByName: db.accounts.get(invite.invitedBy)?.fullName ?? 'Your family',
    invitedBySelf: profile.candidateUserId === invite.invitedBy,
  };
}

/** Invites someone to the profile by phone or email. */
export async function createInvite(
  userId: string,
  profileId: string,
  method: SignInMethod,
  value: string,
  invitedAs: InviteFor | null,
): Promise<FamilyInvite> {
  await delay(400);
  if (!invitedAs || !INVITE_FOR.some((r) => r.value === invitedAs)) throw new Error('Pick who they are.');
  if (!USE_MOCKS) {
    const ok = method === 'phone' ? phoneSchema.safeParse(value.replace(/\D/g, '').slice(-10)) : emailSchema.safeParse(value);
    if (!ok.success) throw new Error(ok.error.issues[0]?.message ?? 'Check the number or email');
    return sb.createInvite(profileId, invitedAs, method, toIdentifier(method, value));
  }
  const profile = db.profiles.get(profileId);
  if (!profile) throw new Error('Profile not found');
  if (!canInvite(userId, { profile, links: linksOf(profileId) })) throw new Error('Friends and well-wishers can’t invite others.');
  if (invitedAs === 'candidate' && profile.candidateUserId) throw new Error('They’re already on this profile.');

  const check = method === 'phone' ? phoneSchema.safeParse(value.replace(/\D/g, '').slice(-10)) : emailSchema.safeParse(value);
  if (!check.success) throw new Error(check.error.issues[0]?.message ?? 'Check the number or email');
  const identifier = toIdentifier(method, value);

  const existingUser = db.identities.get(identifier);
  if (existingUser && isOnProfile(existingUser, { profile, links: linksOf(profileId) })) {
    throw new Error('They’re already on this profile.');
  }
  const pending = db.familyInvites.find((i) => i.profileId === profileId && i.identifier === identifier && i.status === 'pending');
  if (pending) {
    pending.invitedAs = invitedAs;
    return pending;
  }

  const invite: FamilyInvite = {
    id: newId('inv'),
    profileId,
    invitedBy: userId,
    invitedAs,
    method,
    identifier,
    status: 'pending',
    createdAt: new Date().toISOString(),
  };
  db.familyInvites.push(invite);
  return invite;
}

export async function listInvites(profileId: string): Promise<FamilyInvite[]> {
  if (!USE_MOCKS) return sb.listInvites(profileId);
  await delay(100);
  return db.familyInvites.filter((i) => i.profileId === profileId && isLive(i));
}

export async function cancelInvite(userId: string, inviteId: string): Promise<void> {
  if (!USE_MOCKS) return sb.cancelInvite(inviteId);
  await delay(150);
  const invite = db.familyInvites.find((i) => i.id === inviteId);
  if (!invite) return;
  const profile = db.profiles.get(invite.profileId);
  if (!profile || !canInvite(userId, { profile, links: linksOf(invite.profileId) })) throw new Error('Not allowed.');
  invite.status = 'cancelled';
}

/** The pending invite for someone signing in for the first time with this phone or email, if any. */
export async function findInviteFor(identifier: string): Promise<PendingInvite | null> {
  if (!USE_MOCKS) return sb.findMyInvite();
  await delay(100);
  const invite = [...db.familyInvites].reverse().find((i) => i.method !== 'code' && i.identifier === identifier && isLive(i));
  if (!invite) return null;
  const profile = db.profiles.get(invite.profileId);
  if (!profile) return null;
  return {
    invite,
    profileName: profile.fullName,
    profileGender: profile.gender,
    invitedByName: db.accounts.get(invite.invitedBy)?.fullName ?? 'Your family',
    invitedBySelf: profile.candidateUserId === invite.invitedBy,
  };
}

/**
 * The bride/groom joins the profile their family started (founder, 2026-12-07). Their account becomes the
 * profile's candidate, so from now on they send and answer invites (canDecideFor) and the parents' button becomes
 * "Suggest to {name}". Nothing moves: invites, Favourites and conversations belong to the profile, so invites the
 * parents sent stay valid, waiting invites are now theirs to answer, and they see the conversations so far.
 * Phase 5: a `claim_profile(invite_id)` RPC that sets `profiles.candidate_user_id` once.
 */
export async function claimOwnProfile(userId: string, identifier: string, inviteId: string, fullName: string): Promise<void> {
  if (!USE_MOCKS) {
    const name = fullName.trim();
    if (name.length < 2) throw new Error('Please type your name.');
    return sb.claimOwnProfile(inviteId, name);
  }
  await delay(400);
  const invite = db.familyInvites.find((i) => i.id === inviteId && isLive(i));
  if (!invite || invite.invitedAs !== 'candidate' || (invite.method !== 'code' && invite.identifier !== identifier)) {
    throw new Error('This invitation is no longer open.');
  }
  if (db.accounts.has(userId)) throw new Error('You already have an account. Ask them to invite you by phone or email.');
  const profile = db.profiles.get(invite.profileId);
  if (!profile) throw new Error('Profile not found');
  if (profile.candidateUserId) throw new Error('This profile already has its bride or groom.');
  const name = fullName.trim();
  if (name.length < 2) throw new Error('Please type your name.');
  db.accounts.set(userId, {
    id: userId,
    role: 'candidate',
    fullName: name,
    onboardingStep: 'done',
    createdAt: new Date().toISOString(),
  });
  db.profiles.set(profile.id, { ...profile, candidateUserId: userId, fullName: name });
  invite.status = 'joined';
}

/** Creates the invited person's account (as family) and links them to the profile. Onboarding ends here. */
export async function acceptInvite(userId: string, identifier: string, inviteId: string, input: JoinFamily): Promise<void> {
  if (!USE_MOCKS) {
    const v = joinFamilySchema.parse(input);
    const label = INVITE_RELATIONS.find((r) => r.value === v.relation)?.label ?? 'Family';
    return sb.acceptInvite(inviteId, v.fullName, TO_RELATIONSHIP[v.relation], label, v.about);
  }
  await delay(400);
  const invite = db.familyInvites.find((i) => i.id === inviteId && isLive(i));
  // A phone/email invite belongs to that number or email; a code invite to whoever typed the code.
  if (!invite || (invite.method !== 'code' && invite.identifier !== identifier)) {
    throw new Error('This invitation is no longer open.');
  }
  if (db.accounts.has(userId)) throw new Error('You already have an account. Ask them to invite you by phone or email.');
  if (invite.invitedAs === 'candidate') throw new Error('This invitation is for the bride or groom.');
  const v = joinFamilySchema.parse(input);

  const account: Account = {
    id: userId,
    role: 'family_guardian',
    fullName: v.fullName,
    onboardingStep: 'done',
    createdAt: new Date().toISOString(),
  };
  db.accounts.set(userId, account);

  const label = INVITE_RELATIONS.find((r) => r.value === v.relation)?.label ?? 'Family';
  const link: FamilyLink = {
    id: newId('fl'),
    profileId: invite.profileId,
    guardianUserId: userId,
    relationship: TO_RELATIONSHIP[v.relation],
    status: 'active',
    relationshipLabel: label,
    about: v.about,
  };
  db.familyLinks.push(link);
  invite.status = 'joined';
}
