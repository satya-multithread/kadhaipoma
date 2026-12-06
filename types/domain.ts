/**
 * App-level types. They mirror the Supabase schema in PLAN.md §3 (camelCase here, snake_case in SQL).
 * When Phase 5 generates `types/database.ts`, services map database rows to these.
 */

// ───────────── Accounts & roles ─────────────

export type Role = 'candidate' | 'family_guardian';

/** A guardian's relationship to the bride/groom. */
export type Relationship = 'father' | 'mother' | 'sibling' | 'relative' | 'other';

/** Answer to the bot's first question, "Who is this profile for?" */
export type ProfileFor = 'self' | 'son' | 'daughter' | 'brother' | 'sister' | 'relative';

/** Where the account is in onboarding. The root gate routes on this. */
export type OnboardingStep = 'basics' | 'birth' | 'interests' | 'done';

export interface Account {
  id: string; // = auth user id
  role: Role;
  fullName: string;
  onboardingStep: OnboardingStep;
  createdAt: string;
}

export interface Session {
  userId: string;
  /** The phone number or email used to sign in. */
  identifier: string;
}

export type SignInMethod = 'phone' | 'email';

// ───────────── Profiles (bride/groom biodata) ─────────────

export type Gender = 'female' | 'male';
export type MaritalStatus = 'never_married' | 'divorced' | 'widowed' | 'awaiting_divorce';
export type Diet = 'vegetarian' | 'eggetarian' | 'non_vegetarian' | 'vegan';
export type EmploymentType = 'private' | 'government' | 'business' | 'self_employed' | 'not_working';
export type ProfileStatus = 'draft' | 'active' | 'paused' | 'hidden';
/** Partner preference on religion: only their own, or any. */
export type PartnerReligion = 'same' | 'any';
/** Partner preference on caste: only their own, caste no bar, or a few castes they name. */
export type PartnerCaste = 'same' | 'any' | 'chosen';

export interface Profile {
  id: string;
  /** null = the bride/groom isn't on the app (a guardian runs the profile). */
  candidateUserId: string | null;
  createdBy: string;
  status: ProfileStatus;
  // basics
  fullName: string;
  gender: Gender;
  maritalStatus: MaritalStatus;
  /** YYYY-MM-DD. Set at the birth-details step; required before publishing. */
  dateOfBirth: string | null;
  heightCm?: number;
  city?: string;
  // background & languages
  religion?: string;
  community?: string;
  subCaste?: string;
  motherTongue?: string;
  languagesKnown: string[];
  diet?: Diet;
  // who they're looking for (missing = any)
  partnerReligion?: PartnerReligion;
  partnerCaste?: PartnerCaste;
  /** With partnerCaste 'chosen': the castes they're open to, besides their own. */
  partnerCastes?: string[];
  // education & work
  education?: string;
  profession?: string;
  employmentType?: EmploymentType;
  employer?: string;
  workCity?: string;
  // privacy
  blurPhotos: boolean;
  createdAt: string;
}

export interface FamilyLink {
  id: string;
  profileId: string;
  guardianUserId: string;
  relationship: Relationship;
  status: 'active' | 'revoked';
  /** How they described themselves when joining, e.g. "Mother", "Uncle", "Friend". */
  relationshipLabel?: string;
  /** A short paragraph they wrote about the bride/groom. Shown on the profile to other families. */
  about?: string;
}

/** Who an invited person is to the bride/groom. Maps onto `Relationship` for permissions. */
export type InviteRelation =
  | 'father'
  | 'mother'
  | 'brother'
  | 'sister'
  | 'grandparent'
  | 'uncle_aunt'
  | 'cousin'
  | 'friend';

/** An invitation sent by phone or email for someone to join a profile as family or a well-wisher. */
/** Who the person being invited is, picked by whoever sends the invite (kept short on purpose). */
export type InviteFor = 'father' | 'mother' | 'sibling' | 'relative' | 'friend';

export interface FamilyInvite {
  id: string;
  profileId: string;
  invitedBy: string;
  invitedAs: InviteFor;
  method: SignInMethod;
  /** Normalised phone ("+91…") or email: they join by signing in with it. */
  identifier: string;
  status: 'pending' | 'joined' | 'cancelled';
  createdAt: string;
}

/** What an invited person sees when they sign in: who invited them, and for whom. */
export interface PendingInvite {
  invite: FamilyInvite;
  profileName: string;
  profileGender: Gender;
  invitedByName: string;
  /** True when the bride/groom sent the invite themself. */
  invitedBySelf: boolean;
}

/** A family member's or well-wisher's words about the bride/groom. */
export interface FamilyWord {
  by: string;
  relationshipLabel: string;
  text: string;
}

/** Exact birth data. Only people on the profile can read it. */
export interface BirthDetails {
  birthDate: string; // YYYY-MM-DD
  birthTime: string; // HH:mm (24h)
  /** As chosen from the place search, e.g. "Salem, Tamil Nadu, India". */
  birthPlace: string;
  /** Exact coordinates and time zone of the birth place: the horoscope depends on them. */
  birthLatitude: number;
  birthLongitude: number;
  birthTimezone: string; // IANA, e.g. Asia/Kolkata
}

/** A town or city from the place search. */
export interface Place {
  id: string;
  name: string;
  /** State / district / country, for telling places with the same name apart. */
  region: string;
  country: string;
  countryCode: string;
  latitude: number;
  longitude: number;
  timezone: string;
}

/** The shareable horoscope summary. */
export interface Horoscope {
  rasi: string; // moon sign
  nakshatra: string;
  pada: number;
  lagna: string; // ascendant
  doshas: { name: string; present: boolean }[];
  source: 'mock' | 'api';
}

// ───────────── Interests ─────────────

export type InterestCategory =
  | 'music_director'
  | 'music_type'
  | 'movie_type'
  | 'hobby'
  | 'sport_fitness'
  | 'food'
  | 'travel';

export interface InterestTag {
  id: number;
  category: InterestCategory;
  label: string;
  /** Film-industry languages for music directors, used to sort suggestions. */
  languages: string[];
  /** "Other" entries typed by users start unapproved. */
  approved: boolean;
}

// ───────────── Wedding events (v0 prototype; reworked in Phase 4) ─────────────

/** What we pull out of a scanned wedding invitation. */
export interface InvitationExtraction {
  brideName: string;
  groomName: string;
  venueName: string;
  venueAddress: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  confidence: number; // 0..1, overall
}

export interface WeddingEvent {
  id: string;
  brideName: string;
  groomName: string;
  venueName: string;
  venueAddress: string;
  date: string;
  time: string;
  coords: { latitude: number; longitude: number };
  /** Whether this profile agreed to be visible to other families at this wedding. */
  visibleToOthers: boolean;
}

/** Another eligible single attending the same wedding. */
export interface Attendee {
  id: string;
  name: string;
  age: number;
  gender: Gender;
  city: string;
  profession: string;
  community?: string;
  comingWith: string;
  relationToCouple: string;
  mutualConnections: number;
  horoscopeMatch?: number; // out of 10 poruthams
}

export type InterestStatus = 'none' | 'sent' | 'mutual';

// ───────────── Matches (discover feed) ─────────────

/** Another family's bride/groom as shown in the matches feed. Photos stay blurred until an interest is accepted. */
export interface MatchProfile {
  id: string;
  name: string;
  age: number;
  gender: Gender;
  heightCm: number;
  city: string;
  religion: string;
  community?: string;
  motherTongue: string;
  languagesKnown: string[];
  maritalStatus: MaritalStatus;
  diet: Diet;
  education: string;
  profession: string;
  rasi: string;
  nakshatra: string;
  /** Porutham out of 10, against the viewer's horoscope. null when the viewer has no horoscope yet. */
  horoscopeMatch: number | null;
  hasPhoto: boolean;
  /** Who runs the profile: the bride/groom themself, or their family. */
  managedBy: 'self' | 'family';
  about?: string;
  /** What their family and well-wishers say about them. */
  familyWords: FamilyWord[];
  /** Short "why this match" chips, e.g. "Both speak Tamil & English". */
  reasons: string[];
}

export type AgeBand = '21-25' | '26-30' | '31-35' | '36+';

/** The filters shown up front on the matches feed. null = any. */
export interface MatchFilters {
  age: AgeBand | null;
  community: string | null;
  city: string | null;
  rasi: string | null;
  /** Minimum porutham out of 10. */
  minPorutham: number | null;
}

export const NO_FILTERS: MatchFilters = { age: null, community: null, city: null, rasi: null, minPorutham: null };

/** A match who is attending one of the viewer's upcoming weddings (the "Kalyana Virunthu" section). */
export interface WeddingMatch {
  attendee: Attendee;
  event: WeddingEvent;
}

// ───────────── Shortlist & interests ─────────────

/** An interest sent from the matches feed. Accept/decline and chats come in Phase 3. */
export interface SentInterest {
  id: string;
  fromProfileId: string;
  toProfileId: string;
  /** The account that pressed "Send interest". */
  sentBy: string;
  status: 'pending' | 'accepted' | 'declined';
  /** Why they're interested, picked from INTEREST_REASONS. Shown to the other family. */
  reason: string;
  /** An optional line in their own words. */
  note?: string;
  createdAt: string;
}

/** How many interests a profile may still send this week (spam limit). */
export interface InterestQuota {
  limit: number;
  used: number;
  remaining: number;
}

/** Whether the signed-in user may send interests for a profile, and if not, why. */
export type DecideRight = { allowed: true } | { allowed: false; reason: string };
