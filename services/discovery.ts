import type {
  PartnerCaste,
  PartnerReligion,
  AgeBand,
  FamilyWord,
  HeightBand,
  MatchFilters,
  MatchProfile,
  Profile,
  WeddingEvent,
  WeddingMatch,
} from '@/types/domain';
import { fetchAttendees } from './attendees';
import { delay } from './config';
import { keyFromSigns, keyOf, scorePoruthams, formatPorutham } from './horoscope';
import { db } from './mocks/db';
import { usesAstrology } from './permissions';
import { MATCH_POOL, type PoolProfile, seededWeddings } from './mocks/matches';

/**
 * The matches feed: other families' brides/grooms for the profile the user is acting for.
 *
 * Mock mode only for now. Phase 5 replaces this with the `discover_profiles(for_profile_id, filters)` RPC,
 * which applies both sides' must-haves and the §1b score on the server. Same function signatures.
 */

export const AGE_BANDS: { value: AgeBand; label: string }[] = [
  { value: '21-25', label: '21–25' },
  { value: '26-30', label: '26–30' },
  { value: '31-35', label: '31–35' },
  { value: '36+', label: '36+' },
];

export const HEIGHT_BANDS: { value: HeightBand; label: string }[] = [
  { value: 'under-5ft', label: 'Under 5′0″' },
  { value: '5ft-5ft5', label: '5′0″ – 5′5″' },
  { value: '5ft6-5ft11', label: '5′6″ – 5′11″' },
  { value: '6ft+', label: '6′0″ and above' },
];

export const PORUTHAM_OPTIONS: { value: number; label: string }[] = [
  { value: 5, label: '5+ of 10' },
  { value: 7, label: '7+ of 10' },
  { value: 8, label: '8+ of 10' },
];

/** The choices each data-driven filter offers, from the profiles this viewer can see. */
export interface FilterOptions {
  communities: string[];
  cities: string[];
  rasis: string[];
  religions: string[];
  motherTongues: string[];
  languages: string[];
}

export const NO_FILTER_OPTIONS: FilterOptions = {
  communities: [],
  cities: [],
  rasis: [],
  religions: [],
  motherTongues: [],
  languages: [],
};

/** Matches for `viewer`, filtered and sorted by horoscope match (then by how much they have in common). */
export async function fetchMatches(viewer: Profile, filters: MatchFilters): Promise<MatchProfile[]> {
  await delay(350);
  const pool = candidatesFor(viewer);
  const scores = await poruthamScores(viewer, pool);
  return pool
    .map((p) => toMatch(viewer, p, scores.get(p.id) ?? null))
    .filter((m) => passes(m, filters))
    .sort((a, b) => (b.horoscopeMatch ?? 0) - (a.horoscopeMatch ?? 0) || b.reasons.length - a.reasons.length);
}

export async function getMatch(viewer: Profile, matchId: string): Promise<MatchProfile | null> {
  await delay(150);
  // The whole pool, not just the feed, so a profile shortlisted before a preference changed still opens.
  const p = poolFor(viewer).find((c) => c.id === matchId);
  if (!p) return null;
  const scores = await poruthamScores(viewer, [p]);
  return toMatch(viewer, p, scores.get(p.id) ?? null);
}

/**
 * Of these saved or invited profiles, the ones that paused or married since: lists show them as "No longer
 * available" instead of their card. (Supabase: the feed RPC returns only active profiles; this is a small
 * id → first-name lookup for the rest.)
 */
export async function unavailableProfiles(ids: string[]): Promise<{ id: string; name: string }[]> {
  await delay(50);
  return ids
    .map((id) => db.profiles.get(id))
    .filter((p): p is Profile => !!p && p.status !== 'active' && p.status !== 'draft')
    .map((p) => ({ id: p.id, name: p.fullName.split(' ')[0] }));
}

/** The choices each filter offers, taken from the profiles this viewer can actually see. */
export async function getFilterOptions(viewer: Profile): Promise<FilterOptions> {
  await delay(100);
  const pool = candidatesFor(viewer);
  const uniq = (xs: (string | undefined)[]) => [...new Set(xs.filter((x): x is string => !!x))].sort();
  return {
    communities: uniq(pool.map((p) => p.community)),
    cities: uniq(pool.map((p) => p.city)),
    rasis: usesAstrology(viewer) ? uniq(pool.filter((p) => usesAstrology(p)).map((p) => p.rasi)) : [],
    religions: uniq(pool.map((p) => p.religion)),
    motherTongues: uniq(pool.map((p) => p.motherTongue)),
    languages: uniq(pool.flatMap((p) => p.languagesKnown)),
  };
}

/** Weddings this profile is already attending (mock: the seed personas have a few). */
export async function listMyWeddings(profileId: string): Promise<WeddingEvent[]> {
  await delay(150);
  return seededWeddings(profileId);
}

/**
 * "Kalyana Virunthu": matches who will be at the same weddings as you in the next few months.
 * Privacy (CLAUDE.md): only weddings where the viewer turned visibility on count, and only attendees who did the
 * same are returned (enforced by the attendee service / RLS, not here). Each person is listed once, at their
 * soonest shared wedding.
 */
export async function fetchWeddingMatches(viewer: Profile, events: WeddingEvent[]): Promise<WeddingMatch[]> {
  const upcoming = upcomingWeddings(events).filter((e) => e.visibleToOthers);
  const seen = new Set<string>();
  const out: WeddingMatch[] = [];
  for (const event of upcoming) {
    const attendees = await fetchAttendees(event.id, viewer.gender);
    for (const attendee of attendees) {
      if (seen.has(attendee.id)) continue;
      seen.add(attendee.id);
      out.push({ attendee, event });
    }
  }
  return out;
}

/** Weddings from today up to about six months ahead, soonest first. */
export function upcomingWeddings(events: WeddingEvent[]): WeddingEvent[] {
  const today = isoDay(new Date());
  const limit = new Date();
  limit.setMonth(limit.getMonth() + 6);
  const until = isoDay(limit);
  return events.filter((e) => e.date >= today && e.date <= until).sort((a, b) => a.date.localeCompare(b.date));
}

// ───────────── helpers ─────────────

/** Opposite gender, published, never the viewer themself. Seed personas join the static pool. */
function poolFor(viewer: Profile): PoolProfile[] {
  const personas = [...db.profiles.values()]
    .filter((p) => p.status === 'active' && p.id !== viewer.id)
    .map(personaToPool)
    .filter((p): p is PoolProfile => !!p);
  return [...personas, ...MATCH_POOL].filter((p) => p.gender !== viewer.gender);
}

/**
 * The feed: the pool narrowed by religion and caste preference, both ways. A family that wants only their own
 * religion or caste neither sees nor is shown to anyone outside it. (Supabase: the same rule in the feed RPC.)
 */
function candidatesFor(viewer: Profile): PoolProfile[] {
  return poolFor(viewer).filter((p) => accepts(viewer, p) && accepts(p, viewer));
}

interface Background {
  religion?: string;
  community?: string;
  partnerReligion?: PartnerReligion;
  partnerCaste?: PartnerCaste;
  partnerCastes?: string[];
}

const same = (a?: string, b?: string) => (a ?? '').trim().toLowerCase() === (b ?? '').trim().toLowerCase();

/** Whether `who` is open to someone with `other`'s religion and caste. Missing preferences mean any. */
export function accepts(who: Background, other: Background): boolean {
  if (who.partnerReligion === 'same' && who.religion && !same(who.religion, other.religion)) return false;
  if (!who.community) return true;
  if (who.partnerCaste === 'same') return same(who.community, other.community);
  if (who.partnerCaste === 'chosen') {
    return [who.community, ...(who.partnerCastes ?? [])].some((c) => same(c, other.community));
  }
  return true;
}

function personaToPool(p: Profile): PoolProfile | null {
  const astro = usesAstrology(p);
  const h = astro ? db.horoscopes.get(p.id) : undefined;
  const age = ageFrom(p.dateOfBirth);
  if ((astro && !h) || age == null) return null;
  return {
    id: p.id,
    name: p.fullName,
    age,
    gender: p.gender,
    heightCm: p.heightCm ?? 165,
    city: p.city ?? '',
    religion: p.religion ?? '',
    community: p.community,
    partnerReligion: p.partnerReligion,
    partnerCaste: p.partnerCaste,
    partnerCastes: p.partnerCastes,
    motherTongue: p.motherTongue ?? '',
    languagesKnown: p.languagesKnown,
    maritalStatus: p.maritalStatus ?? 'never_married',
    diet: p.diet ?? 'vegetarian',
    education: p.education ?? '',
    profession: p.profession ?? '',
    rasi: h?.rasi ?? '',
    nakshatra: h?.nakshatra ?? '',
    hasPhoto: false,
    managedBy: p.candidateUserId ? 'self' : 'family',
    usesAstrology: astro,
    siblings: p.siblings,
    verifiedAt: p.verifiedAt,
  };
}

/**
 * Porutham out of 10 from the horoscope engine, for the whole list in one call. The viewer needs a horoscope;
 * if the engine can't be reached the feed still shows, without scores.
 */
async function poruthamScores(viewer: Profile, pool: PoolProfile[]): Promise<Map<string, number>> {
  // Horoscope matching off on either side: no scores, and the engine isn't called (founder, 2026-12-07).
  if (!usesAstrology(viewer)) return new Map();
  pool = pool.filter((p) => usesAstrology(p));
  if (pool.length === 0) return new Map();
  const viewerH = db.horoscopes.get(viewer.id);
  const viewerKey = viewerH ? keyOf(viewerH) : null;
  if (!viewerKey) return new Map();
  const candidates = pool.flatMap((p) => {
    const h = db.horoscopes.get(p.id);
    const key = h ? keyOf(h) : keyFromSigns(p.rasi, p.nakshatra);
    return key ? [{ id: p.id, key }] : [];
  });
  try {
    return await scorePoruthams(viewerKey, viewer.gender, candidates);
  } catch (e) {
    console.warn('Porutham scores unavailable:', e instanceof Error ? e.message : e);
    return new Map();
  }
}

function toMatch(viewer: Profile, p: PoolProfile, porutham: number | null): MatchProfile {
  const reasons: string[] = [];
  if (porutham != null) reasons.push(`${formatPorutham(porutham)} porutham`);
  const shared = p.languagesKnown.filter((l) => viewer.languagesKnown.includes(l));
  if (shared.length > 0) reasons.push(`Both speak ${shared.slice(0, 2).join(' & ')}`);
  if (viewer.community && p.community === viewer.community) reasons.push(`Same community`);
  if (viewer.city && p.city === viewer.city) reasons.push(`Also in ${p.city}`);
  if (viewer.diet && p.diet === viewer.diet) reasons.push(viewer.diet === 'vegetarian' ? 'Both vegetarian' : 'Same food preference');

  // A profile with horoscope matching off doesn't share its rasi, star or chart with anyone.
  const shares = usesAstrology(p);
  // Only the yes/no leaves the server, never when or how they were verified.
  const { verifiedAt, ...rest } = p;
  return {
    ...rest,
    verified: !!verifiedAt,
    rasi: shares ? p.rasi : '',
    nakshatra: shares ? p.nakshatra : '',
    sharesHoroscope: shares,
    horoscopeMatch: porutham,
    reasons,
    familyWords: familyWordsFor(p.id),
  };
}

/** Words from the family and well-wishers linked to a seed persona's profile. */
function familyWordsFor(profileId: string): FamilyWord[] {
  return db.familyLinks
    .filter((l) => l.profileId === profileId && l.status === 'active' && l.about)
    .map((l) => ({
      by: db.accounts.get(l.guardianUserId)?.fullName ?? 'Family',
      relationshipLabel: l.relationshipLabel ?? l.relationship,
      text: l.about ?? '',
    }));
}

function passes(m: MatchProfile, f: MatchFilters) {
  if (f.age && !inBand(m.age, f.age)) return false;
  if (f.height && !inHeightBand(m.heightCm, f.height)) return false;
  if (f.maritalStatus && m.maritalStatus !== f.maritalStatus) return false;
  if (f.religion && m.religion !== f.religion) return false;
  if (f.community && m.community !== f.community) return false;
  if (f.motherTongue && m.motherTongue !== f.motherTongue) return false;
  if (f.language && !m.languagesKnown.includes(f.language)) return false;
  if (f.city && m.city !== f.city) return false;
  if (f.diet && m.diet !== f.diet) return false;
  if (f.rasi && m.rasi !== f.rasi) return false;
  if (f.minPorutham != null && (m.horoscopeMatch ?? 0) < f.minPorutham) return false;
  return true;
}

function inBand(age: number, band: AgeBand) {
  switch (band) {
    case '21-25':
      return age >= 21 && age <= 25;
    case '26-30':
      return age >= 26 && age <= 30;
    case '31-35':
      return age >= 31 && age <= 35;
    case '36+':
      return age >= 36;
  }
}

/** 5′0″ = 152 cm, 5′6″ = 168 cm, 6′0″ = 183 cm. */
function inHeightBand(cm: number, band: HeightBand) {
  switch (band) {
    case 'under-5ft':
      return cm < 152;
    case '5ft-5ft5':
      return cm >= 152 && cm < 168;
    case '5ft6-5ft11':
      return cm >= 168 && cm < 183;
    case '6ft+':
      return cm >= 183;
  }
}

function ageFrom(dob: string | null) {
  if (!dob) return null;
  const [y, m, d] = dob.split('-').map(Number);
  const now = new Date();
  let age = now.getFullYear() - y;
  if (now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < d)) age--;
  return age;
}

function isoDay(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
