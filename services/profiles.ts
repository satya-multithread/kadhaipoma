import type { Account, BirthDetails, FamilyLink, Horoscope, OnboardingStep, Profile } from '@/types/domain';
import { type OnboardingBasics, type ProfileEdit, profileEditSchema } from '@/types/schemas';
import { delay } from './config';
import { db, newId } from './mocks/db';
import { canEditProfile } from './permissions';

// ───────────── Accounts ─────────────

export async function getAccount(userId: string): Promise<Account | null> {
  await delay(150);
  return db.accounts.get(userId) ?? null;
}

export async function setOnboardingStep(userId: string, step: OnboardingStep): Promise<void> {
  await delay(100);
  const a = db.accounts.get(userId);
  if (a) db.accounts.set(userId, { ...a, onboardingStep: step });
}

// ───────────── Profiles ─────────────

/** Profiles this user can act for: their own (candidate) plus any they're an active guardian of. */
export async function listProfilesForUser(userId: string): Promise<Profile[]> {
  await delay(150);
  const own = [...db.profiles.values()].filter((p) => p.candidateUserId === userId);
  const guarded = db.familyLinks
    .filter((l) => l.guardianUserId === userId && l.status === 'active')
    .map((l) => db.profiles.get(l.profileId))
    .filter((p): p is Profile => !!p);
  return [...own, ...guarded];
}

export async function getFamilyLinks(profileId: string): Promise<(FamilyLink & { guardianName: string })[]> {
  await delay(100);
  return db.familyLinks
    .filter((l) => l.profileId === profileId && l.status === 'active')
    .map((l) => ({ ...l, guardianName: db.accounts.get(l.guardianUserId)?.fullName ?? 'Family member' }));
}

/**
 * End of the onboarding chat: creates the account (with its role) and a draft profile, plus the guardian's
 * family link when a parent/sibling/relative is signing up.
 * Phase 5: one `create_profile` RPC so it all happens in a single transaction.
 */
export async function createAccountAndProfile(userId: string, a: OnboardingBasics): Promise<Profile> {
  await delay(400);
  const isSelf = a.profileFor === 'self';
  const account: Account = {
    id: userId,
    role: isSelf ? 'candidate' : 'family_guardian',
    fullName: isSelf ? a.fullName : (a.guardianName ?? ''),
    onboardingStep: 'birth',
    createdAt: new Date().toISOString(),
  };
  db.accounts.set(userId, account);

  const profile: Profile = {
    id: newId('p'),
    candidateUserId: isSelf ? userId : null,
    createdBy: userId,
    status: 'draft',
    fullName: a.fullName,
    gender: a.gender,
    maritalStatus: a.maritalStatus,
    dateOfBirth: null,
    heightCm: a.heightCm,
    city: a.city,
    religion: a.religion,
    community: a.community || undefined,
    subCaste: a.community ? a.subCaste || undefined : undefined,
    partnerReligion: a.partnerReligion,
    partnerCaste: a.community ? (a.partnerCaste ?? 'any') : 'any',
    partnerCastes: a.community && a.partnerCaste === 'chosen' ? (a.partnerCastes ?? []) : [],
    motherTongue: a.motherTongue,
    languagesKnown: a.languagesKnown,
    diet: a.diet,
    education: a.education,
    profession: a.profession || undefined,
    employmentType: a.employmentType,
    employer: a.employer || undefined,
    workCity: a.workCity || undefined,
    blurPhotos: true,
    createdAt: new Date().toISOString(),
  };
  db.profiles.set(profile.id, profile);

  if (!isSelf && a.relationship) {
    db.familyLinks.push({
      id: newId('fl'),
      profileId: profile.id,
      guardianUserId: userId,
      relationship: a.relationship,
      status: 'active',
    });
  }
  return profile;
}

/**
 * "Edit details": anyone on the profile (the bride/groom or a linked guardian) can update the biodata given at
 * sign-up. Phase 5: an UPDATE on `profiles`, allowed by RLS only for people on the profile.
 */
export async function updateProfile(userId: string, profileId: string, edit: ProfileEdit): Promise<Profile> {
  await delay(300);
  const p = db.profiles.get(profileId);
  if (!p) throw new Error('Profile not found');
  const links = db.familyLinks.filter((l) => l.profileId === profileId);
  if (!canEditProfile(userId, { profile: p, links })) throw new Error('You can’t edit this profile.');
  const v = profileEditSchema.parse(edit);
  const working = v.employmentType !== 'not_working';
  const updated: Profile = {
    ...p,
    ...v,
    community: v.community || undefined,
    subCaste: v.community ? v.subCaste || undefined : undefined,
    partnerCaste: v.community ? v.partnerCaste : 'any',
    partnerCastes: v.community && v.partnerCaste === 'chosen' ? v.partnerCastes : [],
    profession: working ? v.profession || undefined : undefined,
    employer: working ? v.employer || undefined : undefined,
    workCity: working ? v.workCity || undefined : undefined,
  };
  db.profiles.set(profileId, updated);
  // The bride/groom's own account carries their name too.
  const own = p.candidateUserId ? db.accounts.get(p.candidateUserId) : undefined;
  if (own) db.accounts.set(own.id, { ...own, fullName: updated.fullName });
  return updated;
}

// ───────────── Birth details & horoscope ─────────────

/** Saves exact birth data (owner-only) and the generated horoscope summary; moves onboarding on. */
export async function saveBirthAndHoroscope(
  userId: string,
  profileId: string,
  birth: BirthDetails,
  horoscope: Horoscope,
): Promise<void> {
  await delay(200);
  const p = db.profiles.get(profileId);
  if (!p) throw new Error('Profile not found');
  db.profiles.set(profileId, { ...p, dateOfBirth: birth.birthDate });
  db.birthDetails.set(profileId, birth);
  db.horoscopes.set(profileId, horoscope);
  await setOnboardingStep(userId, 'interests');
}

export async function getHoroscope(profileId: string): Promise<Horoscope | null> {
  await delay(100);
  return db.horoscopes.get(profileId) ?? null;
}

export async function getBirthDetails(profileId: string): Promise<BirthDetails | null> {
  await delay(100);
  return db.birthDetails.get(profileId) ?? null;
}
