import type { Account, FamilyInvite, FamilyLink, InviteFor, InviteRelation, PendingInvite, Relationship, SignInMethod } from '@/types/domain';
import { type JoinFamily, emailSchema, joinFamilySchema, phoneSchema } from '@/types/schemas';
import { toIdentifier } from './auth';
import { delay } from './config';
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
  const profile = db.profiles.get(profileId);
  if (!profile) throw new Error('Profile not found');
  if (!canInvite(userId, { profile, links: linksOf(profileId) })) throw new Error('Friends and well-wishers can’t invite others.');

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
  await delay(100);
  return db.familyInvites.filter((i) => i.profileId === profileId && i.status === 'pending');
}

export async function cancelInvite(userId: string, inviteId: string): Promise<void> {
  await delay(150);
  const invite = db.familyInvites.find((i) => i.id === inviteId);
  if (!invite) return;
  const profile = db.profiles.get(invite.profileId);
  if (!profile || !canInvite(userId, { profile, links: linksOf(invite.profileId) })) throw new Error('Not allowed.');
  invite.status = 'cancelled';
}

/** The pending invite for someone signing in for the first time with this phone or email, if any. */
export async function findInviteFor(identifier: string): Promise<PendingInvite | null> {
  await delay(100);
  const invite = [...db.familyInvites].reverse().find((i) => i.identifier === identifier && i.status === 'pending');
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

/** Creates the invited person's account (as family) and links them to the profile. Onboarding ends here. */
export async function acceptInvite(userId: string, identifier: string, inviteId: string, input: JoinFamily): Promise<void> {
  await delay(400);
  const invite = db.familyInvites.find((i) => i.id === inviteId && i.status === 'pending');
  if (!invite || invite.identifier !== identifier) throw new Error('This invitation is no longer open.');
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
