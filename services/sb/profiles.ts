import type { Account, BirthDetails, FamilyLink, Gender, Horoscope, OnboardingStep, Profile } from '@/types/domain';
import type { OnboardingStart } from '@/types/schemas';
import { check, rpc, supabase } from '../supabase';
import { PHOTO_BUCKET, patchOf, withSignedPhotos } from './common';

interface AccountRow {
  id: string;
  role: Account['role'];
  full_name: string;
  onboarding_step: OnboardingStep;
  notify_invites: boolean;
  created_at: string;
}

export async function getAccount(userId: string): Promise<Account | null> {
  const row = check(await supabase().from('accounts').select('*').eq('id', userId).maybeSingle<AccountRow>());
  return row
    ? { id: row.id, role: row.role, fullName: row.full_name, onboardingStep: row.onboarding_step, createdAt: row.created_at }
    : null;
}

export async function setOnboardingStep(userId: string, step: OnboardingStep): Promise<void> {
  check(await supabase().from('accounts').update({ onboarding_step: step }).eq('id', userId));
}

export async function listProfilesForUser(): Promise<Profile[]> {
  return withSignedPhotos(await rpc<Profile[]>('my_profiles'));
}

export async function getProfile(profileId: string): Promise<Profile> {
  const [p] = await withSignedPhotos([await rpc<Profile>('my_profile', { p_id: profileId })]);
  return p;
}

interface LinkRow {
  id: string;
  profile_id: string;
  guardian_user_id: string;
  relationship: FamilyLink['relationship'];
  relationship_label: string | null;
  about: string | null;
  status: FamilyLink['status'];
}

const toLink = (r: LinkRow): FamilyLink => ({
  id: r.id,
  profileId: r.profile_id,
  guardianUserId: r.guardian_user_id,
  relationship: r.relationship,
  status: r.status,
  relationshipLabel: r.relationship_label ?? undefined,
  about: r.about ?? undefined,
});

export async function getFamilyLinks(profileId: string): Promise<(FamilyLink & { guardianName: string })[]> {
  const rows = check(await supabase().from('family_links').select('*').eq('profile_id', profileId).eq('status', 'active')) as LinkRow[];
  const names = await accountNames(rows.map((r) => r.guardian_user_id));
  return rows.map((r) => ({ ...toLink(r), guardianName: names.get(r.guardian_user_id) ?? 'Family member' }));
}

/** Everyone's links on one profile (any status), for the permission helpers. */
export async function linksOf(profileId: string): Promise<FamilyLink[]> {
  const rows = check(await supabase().from('family_links').select('*').eq('profile_id', profileId)) as LinkRow[];
  return rows.map(toLink);
}

export async function myFamilyLinks(userId: string): Promise<FamilyLink[]> {
  const rows = check(
    await supabase().from('family_links').select('*').eq('guardian_user_id', userId).eq('status', 'active'),
  ) as LinkRow[];
  return rows.map(toLink);
}

export async function accountNames(ids: string[]): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();
  const rows = check(await supabase().from('accounts').select('id, full_name').in('id', [...new Set(ids)])) as {
    id: string;
    full_name: string;
  }[];
  return new Map(rows.map((r) => [r.id, r.full_name]));
}

export async function createAccountAndProfile(a: OnboardingStart): Promise<Profile> {
  return rpc<Profile>('create_account_and_profile', {
    p_profile_for: a.profileFor,
    p_full_name: a.fullName,
    p_gender: a.gender,
    p_guardian_name: a.guardianName ?? null,
    p_relationship: a.relationship ?? null,
  });
}

export async function addChildProfile(a: OnboardingStart): Promise<Profile> {
  return rpc<Profile>('add_child_profile', {
    p_full_name: a.fullName,
    p_gender: a.gender,
    p_relationship: a.relationship ?? 'father',
  });
}

/** Saves these Profile fields (undefined clears a field). The server allows only its own list of fields. */
export async function updateFields(profileId: string, fields: Partial<Profile>): Promise<Profile> {
  const p = await rpc<Profile>('update_profile_fields', { p_id: profileId, patch: patchOf(fields) });
  const [signed] = await withSignedPhotos([p]);
  return signed;
}

/** Sign-up review only: the server allows it before the horoscope is made (migration 16). */
export async function setSignUpGender(profileId: string, gender: Gender): Promise<Profile> {
  const p = await rpc<Profile>('set_signup_gender', { p_id: profileId, p_gender: gender });
  const [signed] = await withSignedPhotos([p]);
  return signed;
}

export async function saveBirth(
  profileId: string,
  birth: Partial<BirthDetails> & { birthDate: string },
  horoscope: Horoscope | null,
  usesAstrology: boolean,
  nextStep: OnboardingStep | null,
): Promise<void> {
  await rpc('save_birth', {
    p_id: profileId,
    p_birth: birth,
    p_horoscope: horoscope,
    p_uses_astrology: usesAstrology,
    p_next_step: nextStep,
  });
}

export async function deleteAccount(): Promise<void> {
  // Photo files of the profiles that go with the account are removed first, while this user may still delete them.
  const ids = await rpc<string[]>('account_deletion_plan');
  for (const id of ids) {
    const { data } = await supabase().storage.from(PHOTO_BUCKET).list(id, { limit: 100 });
    const paths = (data ?? []).map((f) => `${id}/${f.name}`);
    if (paths.length) await supabase().storage.from(PHOTO_BUCKET).remove(paths);
  }
  await rpc('delete_my_account');
  await supabase().auth.signOut();
}

interface HoroscopeRow {
  rasi: string;
  nakshatra: string;
  pada: number;
  lagna: string;
  doshas: Horoscope['doshas'];
  source: Horoscope['source'];
  porutham_key: Horoscope['poruthamKey'] | null;
  birth_chart_path: string | null;
  chart: Horoscope['chart'] | null;
}

export async function getHoroscope(profileId: string): Promise<Horoscope | null> {
  const r = check(await supabase().from('horoscopes').select('*').eq('profile_id', profileId).maybeSingle<HoroscopeRow>());
  if (!r) return null;
  return {
    rasi: r.rasi,
    nakshatra: r.nakshatra,
    pada: r.pada,
    lagna: r.lagna,
    doshas: [], // engine v5.0 dropped dosham; older saved values are not shown
    source: r.source,
    poruthamKey: r.porutham_key ?? undefined,
    birthChartPath: r.birth_chart_path ?? undefined,
    chart: r.chart ?? undefined,
  };
}

interface BirthRow {
  birth_date: string;
  birth_time: string;
  birth_place: string;
  birth_latitude: number;
  birth_longitude: number;
  birth_timezone: string;
}

export async function getBirthDetails(profileId: string): Promise<BirthDetails | null> {
  const r = check(await supabase().from('birth_details').select('*').eq('profile_id', profileId).maybeSingle<BirthRow>());
  if (!r) return null;
  return {
    birthDate: r.birth_date,
    birthTime: r.birth_time,
    birthPlace: r.birth_place,
    birthLatitude: r.birth_latitude,
    birthLongitude: r.birth_longitude,
    birthTimezone: r.birth_timezone,
  };
}
