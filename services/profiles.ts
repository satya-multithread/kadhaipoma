import type { Account, BirthDetails, FamilyDetails, FamilyLink, Gender, Horoscope, MatchFilters, OnboardingStep, PartnerPrefs, Profile } from '@/types/domain';
import {
  type OnboardingStart,
  type ProfileDetails,
  type ProfileEdit,
  aboutSchema,
  familyDetailsSchema,
  partnerPrefsSchema,
  profileDetailsSchema,
  profileEditSchema,
} from '@/types/schemas';
import { isServedReligion } from './community';
import { USE_MOCKS, delay } from './config';
import * as sb from './sb/profiles';
import { db, newId } from './mocks/db';
import { canAddChildProfile, canChangeSettings, canDeleteAccount, canEditProfile } from './permissions';

// ───────────── Accounts ─────────────

export async function getAccount(userId: string): Promise<Account | null> {
  if (!USE_MOCKS) return sb.getAccount(userId);
  await delay(150);
  return db.accounts.get(userId) ?? null;
}

export async function setOnboardingStep(userId: string, step: OnboardingStep): Promise<void> {
  if (!USE_MOCKS) return sb.setOnboardingStep(userId, step);
  await delay(100);
  const a = db.accounts.get(userId);
  if (a) db.accounts.set(userId, { ...a, onboardingStep: step });
}

// ───────────── Profiles ─────────────

/** Profiles this user can act for: their own (candidate) plus any they're an active guardian of. */
export async function listProfilesForUser(userId: string): Promise<Profile[]> {
  if (!USE_MOCKS) return sb.listProfilesForUser();
  await delay(150);
  const own = [...db.profiles.values()].filter((p) => p.candidateUserId === userId);
  const guarded = db.familyLinks
    .filter((l) => l.guardianUserId === userId && l.status === 'active')
    .map((l) => db.profiles.get(l.profileId))
    .filter((p): p is Profile => !!p);
  return [...own, ...guarded];
}

export async function getFamilyLinks(profileId: string): Promise<(FamilyLink & { guardianName: string })[]> {
  if (!USE_MOCKS) return sb.getFamilyLinks(profileId);
  await delay(100);
  return db.familyLinks
    .filter((l) => l.profileId === profileId && l.status === 'active')
    .map((l) => ({ ...l, guardianName: db.accounts.get(l.guardianUserId)?.fullName ?? 'Family member' }));
}

/**
 * True once "Finish the profile" is done: the essentials other families expect (PLAN.md §1b). Until then the
 * profile can browse and shortlist, but not send interests or join a wedding. Phase 5: the `send_interest` RPC
 * and event RLS check the same columns.
 */
export function hasFullDetails(p: Profile): boolean {
  return !!(
    p.maritalStatus &&
    p.religion &&
    p.partnerReligion &&
    p.motherTongue &&
    p.languagesKnown.length > 0 &&
    p.city &&
    p.education &&
    p.employmentType &&
    p.heightCm &&
    p.diet
  );
}

/**
 * End of the sign-up chat: creates the account (with its role) and a draft profile with only the name and
 * bride/groom, plus the guardian's family link when a parent/sibling/relative is signing up.
 * Phase 5: one `create_profile` RPC so it all happens in a single transaction.
 */
export async function createAccountAndProfile(userId: string, a: OnboardingStart): Promise<Profile> {
  if (!USE_MOCKS) {
    const p = await sb.createAccountAndProfile(a);
    const first: Partial<Profile> = {
      ...(a.religion ? { religion: a.religion } : {}),
      ...(a.motherTongue ? { motherTongue: a.motherTongue } : {}),
    };
    return Object.keys(first).length ? sb.updateFields(p.id, first) : p;
  }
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
    religion: a.religion,
    motherTongue: a.motherTongue,
    dateOfBirth: null,
    languagesKnown: [],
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

/** The signed-in person's own active family links (which profiles they run, and as whom). */
export async function myFamilyLinks(userId: string): Promise<FamilyLink[]> {
  if (!USE_MOCKS) return sb.myFamilyLinks(userId);
  await delay(100);
  return db.familyLinks.filter((l) => l.guardianUserId === userId && l.status === 'active');
}

/**
 * A parent adds another son or daughter on the same account (Settings → Account). Makes a draft profile linked
 * to them; their account's onboarding is already done, so the app stays open. Phase 5: an RPC that checks the
 * same rule (canAddChildProfile) before inserting the profile and the family link.
 */
export async function addChildProfile(userId: string, a: OnboardingStart): Promise<Profile> {
  if (!USE_MOCKS) {
    if (a.profileFor !== 'son' && a.profileFor !== 'daughter') throw new Error('Please choose son or daughter.');
    const p = await sb.addChildProfile(a);
    return a.religion ? sb.updateFields(p.id, { religion: a.religion }) : p;
  }
  await delay(400);
  const account = db.accounts.get(userId);
  const links = db.familyLinks.filter((l) => l.guardianUserId === userId);
  if (!canAddChildProfile(account, links)) throw new Error('Only a parent can add another son or daughter.');
  if (a.profileFor !== 'son' && a.profileFor !== 'daughter') throw new Error('Please choose son or daughter.');
  const profile: Profile = {
    id: newId('p'),
    candidateUserId: null,
    createdBy: userId,
    status: 'draft',
    fullName: a.fullName,
    gender: a.gender,
    religion: a.religion,
    motherTongue: a.motherTongue,
    dateOfBirth: null,
    languagesKnown: [],
    blurPhotos: true,
    createdAt: new Date().toISOString(),
  };
  db.profiles.set(profile.id, profile);
  db.familyLinks.push({
    id: newId('fl'),
    profileId: profile.id,
    guardianUserId: userId,
    relationship: a.relationship ?? 'father',
    status: 'active',
  });
  return profile;
}

/**
 * "Edit details": anyone on the profile (the bride/groom or a linked guardian) can update the biodata given at
 * sign-up. Phase 5: an UPDATE on `profiles`, allowed by RLS only for people on the profile.
 */
export async function updateProfile(userId: string, profileId: string, edit: ProfileEdit): Promise<Profile> {
  await delay(300);
  const p = await editableProfile(userId, profileId, 'You can’t edit this profile.');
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
    educationLevel: v.educationLevel || undefined,
    income: working ? v.income : undefined,
  };
  const saved = await persist(p, updated);
  // The bride/groom's own account carries their name too (Supabase: the RPC does it).
  const own = USE_MOCKS && p.candidateUserId ? db.accounts.get(p.candidateUserId) : undefined;
  if (own) db.accounts.set(own.id, { ...own, fullName: updated.fullName });
  return saved;
}

/** "Finish the profile": saves the rest of the essentials. Same people as Edit details may do it. */
export async function completeProfileDetails(userId: string, profileId: string, details: ProfileDetails): Promise<Profile> {
  await delay(300);
  const p = await editableProfile(userId, profileId, 'Only the family can finish this profile.');
  const { fatherOccupation, motherOccupation, livesWithFamily, familyCity, familyStatus, about, ...v } =
    profileDetailsSchema.parse(details);
  const working = v.employmentType !== 'not_working' && v.employmentType !== 'student';
  // Family answers from "Finish the profile" join what the Family details section already holds.
  const familyDetails: FamilyDetails = {
    ...p.familyDetails,
    ...(fatherOccupation ? { fatherOccupation } : {}),
    ...(motherOccupation ? { motherOccupation } : {}),
    ...(livesWithFamily !== undefined ? { livesWithFamily } : {}),
    ...(familyCity ? { familyCity } : {}),
    ...(familyStatus ? { familyStatus } : {}),
  };
  const updated: Profile = {
    ...p,
    ...v,
    about: about || p.about,
    familyDetails: Object.values(familyDetails).some((x) => x !== undefined) ? familyDetails : p.familyDetails,
    country: v.country,
    state: v.country === 'India' ? v.state : undefined,
    community: v.community || undefined,
    subCaste: v.community ? v.subCaste || undefined : undefined,
    partnerCaste: v.community ? (v.partnerCaste ?? 'any') : 'any',
    partnerCastes: v.community && v.partnerCaste === 'chosen' ? (v.partnerCastes ?? []) : [],
    profession: working ? v.profession || undefined : undefined,
    employer: working ? v.employer || undefined : undefined,
    workCity: working ? v.workCity || undefined : undefined,
    income: working ? v.income : undefined,
  };
  return persist(p, updated);
}

/**
 * Sets the family's religion (the one question on app/community.tsx, for profiles made before it was asked at
 * sign-up). A religion we don't serve yet pauses the profile: the server hides it (status 'hidden',
 * paused_by 'community') and the app shows only the "not yet launched" screen. Mock mode does the same here.
 */
export async function setReligion(userId: string, profileId: string, religion: string): Promise<Profile> {
  await delay(200);
  const p = await editableProfile(userId, profileId, 'Only the family can change this.');
  if (!USE_MOCKS) return sb.updateFields(profileId, { religion });
  const served = isServedReligion(religion);
  const updated: Profile = served
    ? { ...p, religion, ...(p.pausedBy === 'community' ? { pausedBy: undefined, status: p.dateOfBirth ? 'active' : 'draft' } : {}) }
    : { ...p, religion, pausedBy: 'community', status: p.dateOfBirth ? 'hidden' : 'draft' };
  return persist(p, updated);
}

/**
 * The sign-up review (app/(onboarding)/birth.tsx): a changed name, religion or mother tongue from the first
 * questions, on the profile they already made. Gender and who it's for are fixed once the profile exists.
 */
export async function updateStartAnswers(
  userId: string,
  profileId: string,
  edit: { fullName?: string; religion?: string; motherTongue?: string; gender?: Gender },
): Promise<Profile> {
  await delay(200);
  let p = await editableProfile(userId, profileId, 'Only the family can change this.');
  // Gender only during sign-up, before the horoscope (the server checks both).
  if (edit.gender && edit.gender !== p.gender) {
    p = USE_MOCKS ? { ...p, gender: edit.gender } : await sb.setSignUpGender(profileId, edit.gender);
    if (USE_MOCKS) db.profiles.set(p.id, p);
  }
  const fullName = blank(edit.fullName);
  const updated: Profile = {
    ...p,
    ...(fullName ? { fullName } : {}),
    ...(blank(edit.religion) ? { religion: blank(edit.religion) } : {}),
    ...(blank(edit.motherTongue) ? { motherTongue: blank(edit.motherTongue) } : {}),
  };
  const saved = await persist(p, updated);
  // The bride/groom's own account carries their name too (Supabase: the RPC does it).
  if (USE_MOCKS && fullName && p.candidateUserId) {
    const own = db.accounts.get(p.candidateUserId);
    if (own) db.accounts.set(own.id, { ...own, fullName });
  }
  return saved;
}

// ───────────── Optional sections ("Complete your profile") ─────────────

/** The profile, if this user may edit it (the bride/groom or linked family, never well-wishers). */
async function editableProfile(userId: string, profileId: string, denied = 'You can’t edit this profile.'): Promise<Profile> {
  if (!USE_MOCKS) {
    const [p, links] = await Promise.all([sb.getProfile(profileId), sb.linksOf(profileId)]);
    if (!canEditProfile(userId, { profile: p, links })) throw new Error(denied);
    return p;
  }
  const p = db.profiles.get(profileId);
  if (!p) throw new Error('Profile not found');
  const links = db.familyLinks.filter((l) => l.profileId === profileId);
  if (!canEditProfile(userId, { profile: p, links })) throw new Error(denied);
  return p;
}

/**
 * Saves the edited profile. Supabase: sends only the fields that changed (the server re-checks who may edit and
 * which fields can change) and returns the saved profile.
 */
async function persist(before: Profile, updated: Profile): Promise<Profile> {
  if (USE_MOCKS) {
    db.profiles.set(updated.id, updated);
    return updated;
  }
  const keys = new Set([...Object.keys(before), ...Object.keys(updated)]) as Set<keyof Profile>;
  const changed: Partial<Profile> = {};
  for (const k of keys) {
    if (JSON.stringify(before[k]) !== JSON.stringify(updated[k])) (changed as Record<string, unknown>)[k] = updated[k];
  }
  return Object.keys(changed).length ? sb.updateFields(updated.id, changed) : updated;
}

const blank = (s?: string) => (s && s.trim() ? s.trim() : undefined);

/** "About": a few lines in their own words, up to 300 characters. An empty text removes it. */
export async function saveAbout(userId: string, profileId: string, text: string): Promise<Profile> {
  await delay(200);
  const p = await editableProfile(userId, profileId);
  const about = text.trim() ? aboutSchema.parse(text) : undefined;
  const updated = { ...p, about };
  return persist(p, updated);
}

/** "Family details": parents' work, family type and values, native place. Every field is optional. */
export async function saveFamilyDetails(userId: string, profileId: string, details: FamilyDetails): Promise<Profile> {
  await delay(200);
  const p = await editableProfile(userId, profileId);
  const v = familyDetailsSchema.parse(details);
  const familyDetails: FamilyDetails = {
    // Keep what "Finish the profile" asked (lives with family, family's town, financial status) unless changed here.
    ...p.familyDetails,
    livesWithFamily: v.livesWithFamily ?? p.familyDetails?.livesWithFamily,
    familyCity: blank(v.familyCity) ?? p.familyDetails?.familyCity,
    familyStatus: v.familyStatus ?? p.familyDetails?.familyStatus,
    fatherOccupation: blank(v.fatherOccupation),
    motherOccupation: blank(v.motherOccupation),
    familyType: v.familyType,
    familyValues: v.familyValues,
    nativePlace: blank(v.nativePlace),
  };
  const updated = { ...p, familyDetails };
  return persist(p, updated);
}

/**
 * Fuller partner preferences with their must-haves. A must-have with nothing chosen is dropped, so it can't hide
 * everyone. Religion and caste stay in their own fields (Edit details, Settings → Caste no bar).
 */
export async function savePartnerPrefs(userId: string, profileId: string, prefs: PartnerPrefs): Promise<Profile> {
  await delay(200);
  const p = await editableProfile(userId, profileId);
  const v = partnerPrefsSchema.parse(prefs);
  const has = {
    age: v.ageMin != null || v.ageMax != null,
    height: v.heightMinCm != null || v.heightMaxCm != null,
    education: !!v.educationMin,
    maritalStatus: (v.maritalStatus?.length ?? 0) > 0,
    location: (v.locations?.length ?? 0) > 0,
    diet: (v.diet?.length ?? 0) > 0,
  };
  // Keeps the Matches filters confirmed after onboarding (saveFeedFilters), which this form doesn't edit.
  const updated = {
    ...p,
    partnerPrefs: { ...v, mustHave: v.mustHave.filter((k) => has[k]), feedFilters: p.partnerPrefs?.feedFilters },
  };
  return persist(p, updated);
}

/** The Matches filters the family confirmed on app/match-preferences.tsx; Matches opens with these. */
export async function saveFeedFilters(userId: string, profileId: string, filters: MatchFilters): Promise<Profile> {
  await delay(150);
  const p = await editableProfile(userId, profileId);
  const kept = Object.fromEntries(Object.entries(filters).filter(([, v]) => v != null)) as Partial<MatchFilters>;
  const updated = { ...p, partnerPrefs: { mustHave: [], ...p.partnerPrefs, feedFilters: kept } };
  return persist(p, updated);
}

// ───────────── Birth details & horoscope ─────────────

/** Saves exact birth data (owner-only) and the generated horoscope summary; moves onboarding on. */
export async function saveBirthAndHoroscope(
  userId: string,
  profileId: string,
  birth: BirthDetails,
  horoscope: Horoscope,
  /** False when adding birth details later from Settings: onboarding is already done. */
  duringOnboarding = true,
): Promise<void> {
  if (!USE_MOCKS) return sb.saveBirth(profileId, birth, horoscope, true, duringOnboarding ? 'horoscope' : null);
  await delay(200);
  const p = db.profiles.get(profileId);
  if (!p) throw new Error('Profile not found');
  // Like the server (save_birth_details): a draft goes live once the birth details are in.
  db.profiles.set(profileId, { ...p, dateOfBirth: birth.birthDate, usesAstrology: true, status: p.status === 'draft' ? 'active' : p.status });
  db.birthDetails.set(profileId, birth);
  db.horoscopes.set(profileId, horoscope);
  if (duringOnboarding) await setOnboardingStep(userId, 'horoscope');
}

/**
 * Sign-up with "No, we don’t" (don't follow astrology): only the date of birth (for age), horoscope matching off, onboarding done.
 * They can switch horoscope matching on later in Settings.
 */
export async function skipHoroscope(userId: string, profileId: string, dateOfBirth: string): Promise<void> {
  if (!USE_MOCKS) return sb.saveBirth(profileId, { birthDate: dateOfBirth }, null, false, 'done');
  await delay(200);
  const p = db.profiles.get(profileId);
  if (!p) throw new Error('Profile not found');
  db.profiles.set(profileId, { ...p, dateOfBirth, usesAstrology: false, status: p.status === 'draft' ? 'active' : p.status });
  await setOnboardingStep(userId, 'done');
}

// ───────────── Settings ─────────────

async function settingsProfile(userId: string, profileId: string): Promise<Profile> {
  if (!USE_MOCKS) {
    const [p, links] = await Promise.all([sb.getProfile(profileId), sb.linksOf(profileId)]);
    if (!canChangeSettings(userId, { profile: p, links })) throw new Error('Only the family can change this.');
    return p;
  }
  const p = db.profiles.get(profileId);
  if (!p) throw new Error('Profile not found');
  const links = db.familyLinks.filter((l) => l.profileId === profileId);
  if (!canChangeSettings(userId, { profile: p, links })) throw new Error('Only the family can change this.');
  return p;
}

/**
 * Horoscope matching on/off. Turning it off hides porutham, charts and reports but never deletes the birth details
 * or horoscope, so turning it back on brings everything back. Phase 5: `profiles.uses_astrology`.
 */
export async function setUsesAstrology(userId: string, profileId: string, on: boolean): Promise<Profile> {
  await delay(150);
  const p = await settingsProfile(userId, profileId);
  return persist(p, { ...p, usesAstrology: on });
}

/** True when the profile's saved caste preference is "caste no bar" (or no caste was given). */
export function isCasteNoBar(p: Pick<Profile, 'community' | 'partnerCaste'>): boolean {
  return !p.community || !p.partnerCaste || p.partnerCaste === 'any';
}

/**
 * "Caste no bar" switch: on = partnerCaste 'any', remembering the earlier choice; off = that choice back
 * (or their own caste if there was none). This is the saved preference that the feed applies both ways.
 */
export async function setCasteNoBar(userId: string, profileId: string, on: boolean): Promise<Profile> {
  await delay(150);
  const p = await settingsProfile(userId, profileId);
  let updated: Profile;
  if (on) {
    const previousPartnerCaste =
      p.partnerCaste && p.partnerCaste !== 'any'
        ? { caste: p.partnerCaste, castes: p.partnerCastes ?? [] }
        : p.previousPartnerCaste;
    updated = { ...p, partnerCaste: 'any', partnerCastes: [], previousPartnerCaste };
  } else {
    if (!p.community) throw new Error('Add your caste in Edit details first.');
    const back = p.previousPartnerCaste ?? { caste: 'same' as const, castes: [] };
    updated = { ...p, partnerCaste: back.caste, partnerCastes: back.caste === 'chosen' ? back.castes : [] };
  }
  return persist(p, updated);
}

/**
 * Delete account (mock): removes the account, the profiles it runs alone and its family links. A profile that
 * someone else on it still runs (a linked guardian, or the bride/groom) stays; only this person's link goes.
 * Phase 5: an Edge Function deletes the auth user and its rows.
 */
export async function deleteAccount(userId: string): Promise<void> {
  if (!USE_MOCKS) return sb.deleteAccount();
  await delay(300);
  const profiles = [...db.profiles.values()].filter(
    (p) => p.candidateUserId === userId || db.familyLinks.some((l) => l.profileId === p.id && l.guardianUserId === userId),
  );
  for (const p of profiles) {
    const links = db.familyLinks.filter((l) => l.profileId === p.id);
    if (!canDeleteAccount(userId, { profile: p, links })) throw new Error('Friends and well-wishers can sign out instead.');
  }
  for (const p of profiles) {
    const others = db.familyLinks.some(
      (l) => l.profileId === p.id && l.guardianUserId !== userId && l.status === 'active' && l.relationship !== 'other',
    );
    const candidateStays = p.candidateUserId != null && p.candidateUserId !== userId;
    if (others || candidateStays) {
      if (p.candidateUserId === userId) db.profiles.set(p.id, { ...p, candidateUserId: null });
      continue;
    }
    db.profiles.delete(p.id);
    db.birthDetails.delete(p.id);
    db.horoscopes.delete(p.id);
    db.familyLinks = db.familyLinks.filter((l) => l.profileId !== p.id);
  }
  db.familyLinks = db.familyLinks.filter((l) => l.guardianUserId !== userId);
  db.accounts.delete(userId);
}

export async function getHoroscope(profileId: string): Promise<Horoscope | null> {
  if (!USE_MOCKS) return sb.getHoroscope(profileId);
  await delay(100);
  return db.horoscopes.get(profileId) ?? null;
}

export async function getBirthDetails(profileId: string): Promise<BirthDetails | null> {
  if (!USE_MOCKS) return sb.getBirthDetails(profileId);
  await delay(100);
  return db.birthDetails.get(profileId) ?? null;
}
