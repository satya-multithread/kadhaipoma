import type {
  MatchReason,
  MatchSort,
  Diet,
  MaritalStatus,
  PartnerPrefs,
  PartnerCaste,
  PartnerReligion,
  AgeBand,
  FamilyWord,
  HeightBand,
  HeightRange,
  AgeRange,
  MatchFilters,
  MatchProfile,
  Profile,
  WeddingEvent,
  WeddingMatch,
} from '@/types/domain';
import { NO_FILTERS } from '@/types/domain';
import { fetchAttendees } from './attendees';
import { USE_MOCKS, delay } from './config';
import { rpc } from './supabase';
import { signPhotoLists } from './sb/common';
import { profileNames } from './sb/social';
import { getFamilyLinks, getHoroscope } from './sb/profiles';
import { ENGINE_ON, keyFromSigns, keyOf, scorePoruthams, scorePoruthamsById, formatPorutham } from './horoscope';
import { db } from './mocks/db';
import { usesAstrology } from './permissions';
import { MATCH_POOL, type PoolProfile, seededWeddings } from './mocks/matches';
import { EDUCATION_LEVELS } from './onboardingScript';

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

export function parseHeightRange(v: string | null | undefined): [number, number] | null {
  const m = v?.match(/^(\d+)-(\d+)$/);
  return m ? [Number(m[1]), Number(m[2])] : null;
}

/** "5 ft 1 in – 5 ft 10 in" for a cm range. */
export function heightRangeLabel(v: string): string {
  const r = parseHeightRange(v);
  if (!r) return v;
  const ftIn = (cm: number) => {
    const inches = Math.round(cm / 2.54);
    return `${Math.floor(inches / 12)} ft ${inches % 12} in`;
  };
  return `${ftIn(r[0])} – ${ftIn(r[1])}`;
}

/**
 * The Matches filters recommended after onboarding (founder, 2026-12-11), from what the family entered:
 *   height     around their own: a bride sees grooms from 1 in shorter to 8 in taller, a groom the mirror of that;
 *   marital    the same as theirs;
 *   community  all when they ticked "caste no bar", otherwise their own community and the same family status;
 *   location   the town the family lives in (or their own city).
 * Education, career, age and the rest are left for them to choose.
 */
export function recommendedFilters(p: Profile): MatchFilters {
  const f: MatchFilters = { ...NO_FILTERS };
  if (p.heightCm) {
    const inch = 2.54;
    const [below, above] = p.gender === 'female' ? [1, 8] : [8, 1];
    const lo = Math.max(135, Math.round(p.heightCm - below * inch));
    const hi = Math.min(213, Math.round(p.heightCm + above * inch));
    f.height = `${lo}-${hi}` as HeightRange;
  }
  if (p.maritalStatus) f.maritalStatus = p.maritalStatus;
  const casteMatters = !!p.community && (p.partnerCaste ?? 'any') !== 'any';
  if (casteMatters) {
    f.community = p.community ?? null;
    f.familyStatus = p.familyDetails?.familyStatus ?? null;
  }
  const city = p.familyDetails?.familyCity ?? p.city;
  if (city) f.city = city;
  return f;
}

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

/** Matches for `viewer`, filtered, in the chosen order (default: best match, see `sortMatches`). */
export async function fetchMatches(
  viewer: Profile,
  filters: MatchFilters,
  sort: MatchSort = 'best',
): Promise<MatchProfile[]> {
  if (!USE_MOCKS) {
    const list = (await serverPool(viewer)).filter((m) => passes(m, filters));
    return sortMatches(list, sort, viewer);
  }
  await delay(350);
  const pool = candidatesFor(viewer);
  const scores = await poruthamScores(viewer, pool);
  const list = pool.map((p) => toMatch(viewer, p, scores.get(p.id) ?? null)).filter((m) => passes(m, filters));
  return sortMatches(list, sort, viewer);
}

export async function getMatch(viewer: Profile, matchId: string): Promise<MatchProfile | null> {
  if (!USE_MOCKS) {
    const card = await rpc<MatchProfile | null>('get_match', { for_profile: viewer.id, match_id: matchId });
    return card ? (await finishCards(viewer, [card]))[0] : null;
  }
  await delay(150);
  // The whole pool, not just the feed, so a profile shortlisted before a preference changed still opens.
  const p = poolFor(viewer).find((c) => c.id === matchId);
  if (!p) return null;
  const scores = await poruthamScores(viewer, [p]);
  return toMatch(viewer, p, scores.get(p.id) ?? null);
}

/**
 * "View my profile": your own profile as another family sees it before any invite is accepted (photos follow your
 * photo choice; no income, no contact). Read-only: the screen shows no invite, favourite or contact actions.
 */
export async function previewAsOthers(p: Profile): Promise<MatchProfile | null> {
  await delay(150);
  const pool = USE_MOCKS ? personaToPool(p) : toPool(p, usesAstrology(p) ? await getHoroscope(p.id) : null);
  if (!pool) return null;
  const stranger: Profile = { ...p, id: 'preview-viewer', languagesKnown: [], community: undefined, city: undefined, diet: undefined };
  const card = toMatch(stranger, pool, null);
  if (USE_MOCKS) return card;
  const words = (await getFamilyLinks(p.id))
    .filter((l) => l.about)
    .map((l) => ({ by: l.guardianName, relationshipLabel: l.relationshipLabel ?? l.relationship, text: l.about ?? '' }));
  return { ...card, familyWords: words };
}

/**
 * Of these saved or invited profiles, the ones that paused or married since: lists show them as "No longer
 * available" instead of their card. (Supabase: the feed RPC returns only active profiles; this is a small
 * id → first-name lookup for the rest.)
 */
export async function unavailableProfiles(ids: string[]): Promise<{ id: string; name: string }[]> {
  if (!USE_MOCKS) {
    const names = await profileNames(ids);
    return [...names.values()]
      .filter((n) => n.status === 'unavailable')
      .map((n) => ({ id: n.id, name: n.full_name.split(' ')[0] }));
  }
  await delay(50);
  return ids
    .map((id) => db.profiles.get(id))
    .filter((p): p is Profile => !!p && p.status !== 'active' && p.status !== 'draft')
    .map((p) => ({ id: p.id, name: p.fullName.split(' ')[0] }));
}

/** The choices each filter offers, taken from the profiles this viewer can actually see. */
export async function getFilterOptions(viewer: Profile): Promise<FilterOptions> {
  await delay(100);
  const uniq = (xs: (string | undefined)[]) => [...new Set(xs.filter((x): x is string => !!x))].sort();
  if (!USE_MOCKS) {
    const list = await serverPool(viewer);
    return {
      communities: uniq(list.map((p) => p.community)),
      cities: uniq(list.map((p) => p.city)),
      rasis: usesAstrology(viewer) ? uniq(list.filter((p) => p.sharesHoroscope).map((p) => p.rasi)) : [],
      religions: uniq(list.map((p) => p.religion)),
      motherTongues: uniq(list.map((p) => p.motherTongue)),
      languages: uniq(list.flatMap((p) => p.languagesKnown)),
    };
  }
  const pool = candidatesFor(viewer);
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
  // Weddings (Phase 4) still run on demo data; with real accounts the section stays empty until then.
  if (!USE_MOCKS) return [];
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
    .filter((p) => p.status === 'active' && p.id !== viewer.id && !sameFamily(viewer.id, p.id))
    .map(personaToPool)
    .filter((p): p is PoolProfile => !!p);
  return [...personas, ...MATCH_POOL].filter((p) => p.gender !== viewer.gender);
}

/**
 * Two profiles run by the same family member (a brother and sister both run by their father) never see each
 * other. (Supabase: the feed RPC excludes profiles that share an active guardian.)
 */
function sameFamily(a: string, b: string): boolean {
  const guardians = (id: string) =>
    db.familyLinks.filter((l) => l.profileId === id && l.status === 'active' && l.relationship !== 'other').map((l) => l.guardianUserId);
  const ga = guardians(a);
  return guardians(b).some((g) => ga.includes(g));
}

/**
 * The feed: the pool narrowed by religion and caste preference, both ways. A family that wants only their own
 * religion or caste neither sees nor is shown to anyone outside it. (Supabase: the same rule in the feed RPC.)
 */
function candidatesFor(viewer: Profile): PoolProfile[] {
  const me = traitsOf(viewer);
  return poolFor(viewer).filter(
    (p) => accepts(viewer, p) && accepts(p, viewer) && meetsMustHaves(viewer.partnerPrefs, p) && meetsMustHaves(p.partnerPrefs, me),
  );
}

/** What must-haves are checked against. A value that isn't known never rules someone out. */
interface Traits {
  age?: number;
  heightCm?: number;
  educationLevel?: string;
  maritalStatus?: MaritalStatus;
  city?: string;
  diet?: Diet;
}

function traitsOf(p: Profile): Traits {
  return {
    age: ageFrom(p.dateOfBirth) ?? undefined,
    heightCm: p.heightCm,
    educationLevel: p.educationLevel,
    maritalStatus: p.maritalStatus,
    city: p.city,
    diet: p.diet,
  };
}

/**
 * Whether `other` meets every must-have in `prefs`. Nice-to-haves (preferences not marked must-have) never hide
 * anyone. Applied both ways, like religion and caste. (Supabase: the same rule in the feed RPC.)
 */
export function meetsMustHaves(prefs: PartnerPrefs | undefined, other: Traits): boolean {
  if (!prefs) return true;
  const must = new Set(prefs.mustHave);
  if (must.has('age') && other.age != null) {
    if (prefs.ageMin != null && other.age < prefs.ageMin) return false;
    if (prefs.ageMax != null && other.age > prefs.ageMax) return false;
  }
  if (must.has('height') && other.heightCm != null) {
    if (prefs.heightMinCm != null && other.heightCm < prefs.heightMinCm) return false;
    if (prefs.heightMaxCm != null && other.heightCm > prefs.heightMaxCm) return false;
  }
  if (must.has('education') && prefs.educationMin && other.educationLevel) {
    const rank = (l: string) => EDUCATION_LEVELS.indexOf(l);
    if (rank(other.educationLevel) >= 0 && rank(other.educationLevel) < rank(prefs.educationMin)) return false;
  }
  if (must.has('maritalStatus') && prefs.maritalStatus?.length && other.maritalStatus) {
    if (!prefs.maritalStatus.includes(other.maritalStatus)) return false;
  }
  if (must.has('location') && prefs.locations?.length && other.city) {
    if (!prefs.locations.some((c) => same(c, other.city))) return false;
  }
  if (must.has('diet') && prefs.diet?.length && other.diet) {
    if (!prefs.diet.includes(other.diet)) return false;
  }
  return true;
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

/**
 * Supabase: the server applies the two-way rules (religion, caste, must-haves, same family, hidden) and returns
 * only what other families may see. The app adds the "why this match" chips and signed photo links.
 * Porutham scores come from the horoscope Edge Function, which reads both horoscopes on the server.
 */
async function serverPool(viewer: Profile): Promise<MatchProfile[]> {
  return finishCards(viewer, await rpc<MatchProfile[]>('discover_profiles', { for_profile: viewer.id }));
}

async function finishCards(viewer: Profile, cards: MatchProfile[]): Promise<MatchProfile[]> {
  const [photos, scores] = await Promise.all([signPhotoLists(cards.map((c) => c.photos ?? [])), serverScores(viewer, cards)]);
  return cards.map((c, i) => {
    const porutham = scores.get(c.id) ?? null;
    return {
      ...c,
      languagesKnown: c.languagesKnown ?? [],
      familyWords: c.familyWords ?? [],
      photos: photos[i],
      horoscopeMatch: porutham,
      reasons: reasonsFor(viewer, c, porutham),
    };
  });
}

/** Porutham x/10 from the server. Astrology off for the viewer: no scores and no call (founder, 2026-12-07). */
async function serverScores(viewer: Profile, cards: MatchProfile[]): Promise<Map<string, number>> {
  if (!ENGINE_ON || !usesAstrology(viewer)) return new Map();
  const ids = cards.filter((c) => c.sharesHoroscope).map((c) => c.id);
  try {
    return await scorePoruthamsById(viewer.id, ids);
  } catch (e) {
    console.warn('Porutham scores unavailable:', e instanceof Error ? e.message : e);
    return new Map();
  }
}

function personaToPool(p: Profile): PoolProfile | null {
  return toPool(p, usesAstrology(p) ? db.horoscopes.get(p.id) : undefined);
}

function toPool(p: Profile, h: { rasi: string; nakshatra: string } | null | undefined): PoolProfile | null {
  const astro = usesAstrology(p);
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
    educationLevel: p.educationLevel,
    profession: p.profession ?? '',
    rasi: h?.rasi ?? '',
    nakshatra: h?.nakshatra ?? '',
    hasPhoto: (p.photos?.length ?? 0) > 0,
    photos: p.photos,
    photoVisibility: p.photoVisibility,
    managedBy: p.candidateUserId ? 'self' : 'family',
    usesAstrology: astro,
    siblings: p.siblings,
    verifiedAt: p.verifiedAt,
    about: p.about,
    familyDetails: p.familyDetails,
    partnerPrefs: p.partnerPrefs,
    joinedAt: p.createdAt,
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

function reasonsFor(
  viewer: Profile,
  p: Pick<PoolProfile, 'languagesKnown' | 'community' | 'city' | 'diet'>,
  porutham: number | null,
): MatchReason[] {
  const reasons: MatchReason[] = [];
  if (porutham != null) reasons.push({ kind: 'porutham', text: 'Porutham {score}', params: { score: formatPorutham(porutham) } });
  const shared = p.languagesKnown.filter((l) => viewer.languagesKnown.includes(l));
  if (shared.length > 1) reasons.push({ kind: 'language', text: 'Both speak {a} & {b}', params: { a: shared[0], b: shared[1] } });
  else if (shared.length === 1) reasons.push({ kind: 'language', text: 'Both speak {a}', params: { a: shared[0] } });
  if (viewer.community && p.community === viewer.community) reasons.push({ kind: 'community', text: 'Same community' });
  if (viewer.city && p.city === viewer.city) reasons.push({ kind: 'city', text: 'Also in {city}', params: { city: p.city } });
  if (viewer.diet && p.diet === viewer.diet)
    reasons.push({ kind: 'diet', text: viewer.diet === 'vegetarian' ? 'Both vegetarian' : 'Same food preference' });
  return reasons;
}

function toMatch(viewer: Profile, p: PoolProfile, porutham: number | null): MatchProfile {
  const reasons = reasonsFor(viewer, p, porutham);

  // A profile with horoscope matching off doesn't share its rasi, star or chart with anyone.
  const shares = usesAstrology(p);
  // Only the yes/no leaves the server, never when or how they were verified.
  // Partner preferences and the education level stay on the server: they only decide who's in the feed.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { verifiedAt, photos, photoVisibility, partnerPrefs, educationLevel, ...rest } = p;
  // Photos: everyone, or only once an invite between the two families is accepted (the default).
  const seePhotos = photoVisibility === 'everyone' || acceptedBetween(viewer.id, p.id);
  return {
    ...rest,
    verified: !!verifiedAt,
    photos: seePhotos ? (photos ?? []).map(({ uri, thumbUri, width, height }) => ({ uri, thumbUri, width, height })) : [],
    rasi: shares ? p.rasi : '',
    nakshatra: shares ? p.nakshatra : '',
    sharesHoroscope: shares,
    horoscopeMatch: porutham,
    reasons,
    familyWords: familyWordsFor(p.id),
    joinedAt: p.joinedAt ?? seedJoinedAt(p.id),
  };
}

/** Demo only: seed personas joined a few days apart, the later in the pool the newer. */
function seedJoinedAt(id: string): string {
  const i = Math.max(0, MATCH_POOL.findIndex((p) => p.id === id));
  return new Date(Date.UTC(2026, 9, 1) + i * 4 * 86_400_000).toISOString();
}

/**
 * Feed order. "best": the porutham score first when the viewer follows astrology (no scores otherwise), then how much
 * the two have in common. "nearest": the viewer's own town first, then best. "age": youngest first. Ties keep best.
 */
function sortMatches(list: MatchProfile[], sort: MatchSort, viewer: Profile): MatchProfile[] {
  const best = (a: MatchProfile, b: MatchProfile) =>
    (b.horoscopeMatch ?? 0) - (a.horoscopeMatch ?? 0) || b.reasons.length - a.reasons.length;
  const near = (m: MatchProfile) => (viewer.city && m.city === viewer.city ? 0 : 1);
  const by: Record<MatchSort, (a: MatchProfile, b: MatchProfile) => number> = {
    best,
    newest: (a, b) => (b.joinedAt ?? '').localeCompare(a.joinedAt ?? '') || best(a, b),
    nearest: (a, b) => near(a) - near(b) || best(a, b),
    age: (a, b) => a.age - b.age || best(a, b),
  };
  return [...list].sort(by[sort]);
}

/** Whether an invite between these two profiles (either way) was accepted. (Supabase: the same check in RLS.) */
function acceptedBetween(a: string, b: string): boolean {
  return db.sentInterests.some(
    (i) => i.status === 'accepted' && ((i.fromProfileId === a && i.toProfileId === b) || (i.fromProfileId === b && i.toProfileId === a)),
  );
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
  if (f.familyStatus && m.familyDetails?.familyStatus && m.familyDetails.familyStatus !== f.familyStatus) return false;
  return true;
}

function inBand(age: number, band: AgeBand | AgeRange) {
  const range = parseHeightRange(band); // same "a-b" shape
  if (range) return age >= range[0] && age <= range[1];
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
function inHeightBand(cm: number, band: HeightBand | HeightRange) {
  const range = parseHeightRange(band);
  if (range) return cm >= range[0] && cm <= range[1];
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
