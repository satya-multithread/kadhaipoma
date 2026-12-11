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
export type OnboardingStep = 'basics' | 'birth' | 'horoscope' | 'done';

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
/**
 * Work sector (founder, 2026-12-11). 'business' covers business and self-employed now; 'self_employed' stays for
 * profiles saved before that.
 */
export type EmploymentType = 'private' | 'government' | 'defence' | 'business' | 'self_employed' | 'not_working' | 'student';
/**
 * draft: not published yet. active: in the feed. paused: hidden for now (their choice, or no answer to the
 * quarterly "still looking?" check). married: hidden for good unless they undo it. hidden: taken down.
 */
export type ProfileStatus = 'draft' | 'active' | 'paused' | 'married' | 'hidden';
/** The answer to the quarterly "Are you still looking?" check (services/statusCheck.ts). */
export type CheckAnswer = 'still_looking' | 'married' | 'paused';
/** Partner preference on religion: only their own, or any. */
export type PartnerReligion = 'same' | 'any';
/** Partner preference on caste: only their own, caste no bar, or a few castes they name. */
export type PartnerCaste = 'same' | 'any' | 'chosen';

/** Income as a band. Private: shown only to a family after an interest between them is accepted (PLAN.md §1). */
export interface Income {
  /** Monthly salary for jobs, yearly income for business and self-employed. */
  period: 'monthly' | 'yearly';
  /** One of MONTHLY_INCOME / YEARLY_INCOME in services/onboardingScript.ts. */
  range: string;
}

export interface Profile {
  id: string;
  /** null = the bride/groom isn't on the app (a guardian runs the profile). */
  candidateUserId: string | null;
  createdBy: string;
  status: ProfileStatus;
  // basics
  fullName: string;
  gender: Gender;
  /** Missing until "Finish the profile" (see `hasFullDetails` in services/profiles.ts). */
  maritalStatus?: MaritalStatus;
  /** YYYY-MM-DD. Set at the birth-details step; required before publishing. */
  dateOfBirth: string | null;
  heightCm?: number;
  /** Where the bride/groom lives now (founder, 2026-12-11): the family may be in India while they work abroad. */
  country?: string;
  /** Indian state, when the country is India. */
  state?: string;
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
  /** The tapped level, e.g. "Bachelor’s degree"; `education` is the degree they typed. */
  educationLevel?: string;
  education?: string;
  profession?: string;
  employmentType?: EmploymentType;
  employer?: string;
  workCity?: string;
  /**
   * Private. Missing = they chose "prefer not to say now". Never copied into what other families see
   * (services/discovery.ts); Phase 3 shows it to a family once an interest between them is accepted, and Phase 5
   * keeps it in a separate table that RLS opens only to the two families of an accepted interest.
   */
  income?: Income;
  /** Brothers and sisters, elder and younger (founder, 2026-12-07). Normal matrimony info: other families see it. */
  siblings?: Siblings;
  /**
   * Horoscope matching on or off (founder, 2026-12-07). Off: no porutham, charts or reports for this profile,
   * and other families don't see its rasi, star or chart. Turning it off never deletes birth details. Missing = on.
   */
  usesAstrology?: boolean;
  /** The caste choice before "Caste no bar" was switched on, so switching it off brings it back. */
  previousPartnerCaste?: { caste: PartnerCaste; castes: string[] };
  /**
   * When the bride/groom's identity was verified (Aadhaar via a licensed KYC provider, PLAN.md). Belongs to the
   * bride/groom only, never to family members or well-wishers. Set only by the server verification flow, never
   * from the app (RLS). Missing = not verified.
   */
  verifiedAt?: string;
  // still looking? (founder, 2026-12-07; services/statusCheck.ts)
  /** Last time the bride/groom or a linked family member opened the app. Well-wishers don't count. */
  lastActiveAt?: string;
  /** When the quarterly check last asked this profile "Are you still looking?". */
  checkAskedAt?: string;
  /** When the family last answered it. An ask newer than this is waiting for an answer. */
  lastCheckAt?: string;
  checkAnswer?: CheckAnswer;
  /** Why it's paused: the family chose to, or nobody answered the check within 30 days. */
  /** 'community': hidden because its religion is one we don't serve yet (services/community.ts). */
  pausedBy?: 'family' | 'no_answer' | 'community';
  /** Answer to "Was it through Kadhaipoma?" after marking married. Missing = not answered. */
  marriedThroughUs?: boolean;
  // optional sections (Phase 2: "Complete your profile", services/completeness.ts)
  /** A few lines in their own words (up to 300 characters). Other families see it. */
  about?: string;
  /** Parents' work, family type and values, native place. Other families see it. */
  familyDetails?: FamilyDetails;
  /** Whether contact details are saved (the details themselves live apart, in services/contacts.ts). */
  hasContact?: boolean;
  /** Fuller partner preferences. Must-haves apply both ways in Matches (services/discovery.ts). */
  partnerPrefs?: PartnerPrefs;
  // photos (Phase 2, founder 2026-12-07; services/photos.ts)
  /** Up to 6 photos; the first is the main photo. Optional: a profile can have none. */
  photos?: ProfilePhoto[];
  /** Who sees the photos. Missing = 'accepted' (only families whose invite with this profile was accepted). */
  photoVisibility?: PhotoVisibility;
  // privacy
  /** Older flag from before photo visibility; kept for the seed data. `photoVisibility` decides now. */
  blurPhotos: boolean;
  createdAt: string;
}

export type FamilyType = 'nuclear' | 'joint';
/** The family's financial standing, each explained in plain words when picked (FAMILY_STATUS in onboardingScript). */
export type FamilyStatus = 'affluent' | 'upper_middle' | 'middle' | 'modest';
export type FamilyValues = 'traditional' | 'moderate' | 'liberal';

/** The optional "Family details" section. Siblings live on the profile itself. */
export interface FamilyDetails {
  fatherOccupation?: string;
  motherOccupation?: string;
  familyType?: FamilyType;
  familyValues?: FamilyValues;
  /** Their native place (sondha ooru), e.g. "Kumbakonam". */
  nativePlace?: string;
  /** Does the bride/groom live with the family? */
  livesWithFamily?: boolean;
  /** Where the family lives (the parents' town), which can differ from where the bride/groom works. */
  familyCity?: string;
  familyStatus?: FamilyStatus;
}

/** One preference that can be marked a must-have. */
export type PrefKey = 'age' | 'height' | 'education' | 'maritalStatus' | 'location' | 'diet';

/**
 * Fuller partner preferences. Each one is a nice-to-have unless it's in `mustHave`; must-haves narrow Matches both
 * ways (neither side sees nor is shown to someone outside the other's must-haves). Missing = any.
 */
export interface PartnerPrefs {
  ageMin?: number;
  ageMax?: number;
  heightMinCm?: number;
  heightMaxCm?: number;
  /** The lowest level from EDUCATION_LEVELS they're looking for. */
  educationMin?: string;
  maritalStatus?: MaritalStatus[];
  /** Cities they'd like the partner to live in. */
  locations?: string[];
  diet?: Diet[];
  mustHave: PrefKey[];
  /**
   * The Matches filters recommended after onboarding and confirmed by the family (app/match-preferences.tsx).
   * Matches opens with these; absent = the recommendation hasn't been shown yet.
   */
  feedFilters?: Partial<MatchFilters>;
}

/** Who can see a profile's photos: everyone who sees the profile, or only after an invite is accepted (default). */
export type PhotoVisibility = 'everyone' | 'accepted';

/** One photo: resized full image (about 1280 px wide) and a small thumbnail for lists. */
export interface ProfilePhoto {
  id: string;
  uri: string;
  thumbUri: string;
  width: number;
  height: number;
  addedAt: string;
}

/** How many brothers and sisters, elder and younger than the bride/groom. */
export interface Siblings {
  elderBrothers: number;
  youngerBrothers: number;
  elderSisters: number;
  youngerSisters: number;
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
/** 'candidate': the bride/groom themself, joining a profile their family started (takes over invites). */
export type InviteFor = 'candidate' | 'father' | 'mother' | 'sibling' | 'relative' | 'friend';

export interface FamilyInvite {
  id: string;
  profileId: string;
  invitedBy: string;
  invitedAs: InviteFor;
  /** phone/email: they join by signing in with it. code: they type the 6-character code when they join. */
  method: SignInMethod | 'code';
  /** Normalised phone ("+91…") or email; empty for a code invite. */
  identifier: string;
  /** For a code invite: 6 characters, no look-alike letters (e.g. "K7MP4Q"). */
  code?: string;
  /** For a code invite: it stops working after this (7 days after it was made). */
  expiresAt?: string;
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
  /** 'engine' = calculated by the South Indian horoscope engine; 'mock' = demo values. */
  source: 'mock' | 'api' | 'engine';
  /** The small key the engine scores porutham from (stored with the profile, ~300 bytes). */
  poruthamKey?: PoruthamKey;
  /** The free one-page birth chart (jathagam) PDF, when the engine could make it. App-relative path. */
  birthChartPath?: string;
  /** Where each planet sits, for drawing the rasi and navamsa charts in the app (about 300 bytes, no image). */
  chart?: ChartPlacement[];
}

/** The bodies drawn in a South Indian chart. */
export type ChartBody =
  | 'Lagna'
  | 'Sun'
  | 'Moon'
  | 'Mars'
  | 'Mercury'
  | 'Jupiter'
  | 'Venus'
  | 'Saturn'
  | 'Rahu'
  | 'Ketu'
  | 'Maandi';

/** One body's sign (0 = Mesham … 11 = Meenam) in the rasi chart and in the navamsa chart. */
export interface ChartPlacement {
  body: ChartBody;
  sign: number;
  navamsa: number;
  /** Retrograde (vakram). */
  retro?: boolean;
  /** Combust: too close to the Sun (engine v5.1+). Marked (அ) / (C) in light grey. */
  combust?: boolean;
  /** A minor body (Maandi, engine v5.1+). Drawn smaller, in light grey. */
  minor?: boolean;
}

/**
 * What the horoscope engine needs to score porutham between two people. `nak` (0–26) and `rasi` (0–11) are the
 * moon's star and sign; the rest feed the detailed report. Kept as the engine returns it.
 */
export interface PoruthamKey {
  nak: number;
  rasi: number;
  pada?: number;
  lagna?: number;
  dasa_changes?: string[];
  nakshatra?: string;
  rasi_name?: string;
  ruleset?: string;
  v?: number;
}

/** The language a paid report is written in. Chosen at payment time. */
export type ReportLanguage = 'ta' | 'en';

/** The two paid PDF reports. */
export type PaidReport = 'porutham_report' | 'full_report';

/** A paid report kept with the profile that bought it, so the family can open it again any time. */
export interface SavedReport {
  id: string;
  /** The profile that paid for it. */
  profileId: string;
  product: PaidReport;
  language: ReportLanguage;
  /** App-relative path of the PDF (open with `reportUrl`). */
  pdfPath: string;
  /** For a porutham report: the other profile. */
  matchId?: string;
  createdAt: string;
}

// ───────────── Interests ─────────────

export type InterestCategory =
  | 'music_director'
  | 'music_type'
  | 'movie_type'
  | 'hobby'
  | 'sport_fitness'
  | 'food'
  | 'travel'
  // The chip groups from the competitor study (2026-12-11): Creative, Fun, Other interests (Fitness = sport_fitness).
  | 'creative'
  | 'fun'
  | 'lifestyle';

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
  /** Identity verified: the tick after the name. */
  verified?: boolean;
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
  country?: string;
  state?: string;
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
  siblings?: Siblings;
  /** False when this profile turned horoscope matching off: rasi, star and chart are not shown (empty). */
  sharesHoroscope: boolean;
  /** The bride/groom's identity is verified: a small tick after the name (components/VerifiedBadge.tsx). */
  verified: boolean;
  hasPhoto: boolean;
  /**
   * The photos this viewer may see (main first), as full and thumbnail uris. Empty when there are none, or when
   * they're only shown after an accepted invite and this viewer has none yet ("Photo after acceptance").
   */
  photos: { uri: string; thumbUri: string; width?: number; height?: number }[];
  /** Who runs the profile: the bride/groom themself, or their family. */
  managedBy: 'self' | 'family';
  about?: string;
  familyDetails?: FamilyDetails;
  /** What their family and well-wishers say about them. */
  familyWords: FamilyWord[];
  /** Short "why this match" chips, e.g. "Both speak {a} & {b}" with a = Tamil, b = English. */
  reasons: MatchReason[];
  /** When the profile joined, for "Newest first". */
  joinedAt?: string;
}

/** How the matches feed is ordered (the Sort sheet). Supabase: the feed RPC takes the same values. */
export type MatchSort = 'best' | 'newest' | 'nearest' | 'age';

/** One "why this match" chip: English text with `{placeholders}`, translated with `t(text, params)`. */
export interface MatchReason {
  /** 'porutham' is the horoscope score; the card shows it as its own pill and skips this chip. */
  kind: 'porutham' | 'language' | 'community' | 'city' | 'diet';
  text: string;
  /** Words that are translated too (languages); places and numbers are not. */
  params?: Record<string, string>;
}

export type AgeBand = '21-25' | '26-30' | '31-35' | '36+';

/** The filters shown up front on the matches feed. null = any. */
export type HeightBand = 'under-5ft' | '5ft-5ft5' | '5ft6-5ft11' | '6ft+';
/** A height range in cm, "155-178": the recommended filter set around the profile's own height. */
export type HeightRange = `${number}-${number}`;
/** An age range in years, "24-30", set with the slider on the search page. */
export type AgeRange = `${number}-${number}`;

export interface MatchFilters {
  age: AgeBand | AgeRange | null;
  height: HeightBand | HeightRange | null;
  maritalStatus: MaritalStatus | null;
  religion: string | null;
  community: string | null;
  motherTongue: string | null;
  /** Speaks this language (any of their languages known). */
  language: string | null;
  city: string | null;
  diet: Diet | null;
  rasi: string | null;
  /** Minimum porutham out of 10. */
  minPorutham: number | null;
  /** Family's financial status; profiles that haven't said still show. */
  familyStatus: FamilyStatus | null;
}

export const NO_FILTERS: MatchFilters = {
  age: null,
  height: null,
  maritalStatus: null,
  religion: null,
  community: null,
  motherTongue: null,
  language: null,
  city: null,
  diet: null,
  rasi: null,
  minPorutham: null,
  familyStatus: null,
};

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
  /** Why they're interested: one or more of INTEREST_REASONS, in the order picked. Shown to the other family. */
  reasons: string[];
  /** An optional line in their own words. */
  note?: string;
  createdAt: string;
  /** When the other family accepted or declined. */
  respondedAt?: string;
}

/** A profile someone chose "Don't show" for: it leaves their own Matches, Favourites and Kalyana Virunthu. */
export interface HiddenProfile {
  id: string;
  name: string;
  hiddenAt: string;
}

/**
 * One line in the bell's list. Shown in the UI as an "invite" (founder, 2026-12-06): "{name}'s family would like
 * to talk" (they invited us) or "{name}'s family accepted your invite". Declines are never shown.
 */
export interface AppNotification {
  id: string;
  /** still_looking: the quarterly check asking this profile's own family (profileId is their own profile). */
  kind: 'invited' | 'accepted' | 'still_looking';
  /** The other family's profile (opens on tap). */
  profileId: string;
  name: string;
  /** The other profile is verified: the tick after the name. */
  verified?: boolean;
  at: string;
  unread: boolean;
}

/**
 * A message in the conversation between two families whose invite was accepted. It lives inside the other
 * profile (never a general chat inbox), and anyone on either profile except friends/well-wishers can write.
 */
export interface ConversationMessage {
  id: string;
  /** The two profile ids, sorted and joined with "|". */
  pairKey: string;
  /** The side that wrote it. */
  fromProfileId: string;
  /** The account that wrote it (null for the demo families who aren't real accounts). */
  authorUserId: string | null;
  /** "Karthik", "Lakshmi Sundaram". */
  authorName: string;
  /** Their place in the family: "Groom", "Mother". */
  authorLabel: string;
  text: string;
  createdAt: string;
}

/** How many interests a profile may still send this week (spam limit). */
export interface InterestQuota {
  limit: number;
  used: number;
  remaining: number;
}

/** Whether the signed-in user may send interests for a profile, and if not, why. */
/** `reason` is an English key for t(); `params` fill its {placeholders} (e.g. the bride/groom's name). */
export type DecideRight = { allowed: true } | { allowed: false; reason: string; params?: Record<string, string> };

/**
 * Who another family should call or write to, shown to them only after an invite between the two is accepted
 * (founder, 2026-12-07). Never part of Profile, MatchProfile, the feed, events or the preview.
 */
export interface ContactDetails {
  /** The parent or guardian to ask for, e.g. "Ramesh Krishnan". */
  personName: string;
  /** Who they are to the bride/groom. Only a parent or guardian (founder, 2026-12-07). */
  relation: ContactRelation;
  /** 10-digit Indian mobile number, without +91. */
  phone: string;
  /** Their work, e.g. "Retired teacher". Optional; when missing, the father's/mother's occupation is used. */
  work?: string;
}

/**
 * A family's contact as another family sees it on the profile (services/contacts.ts): the number masked to its last
 * two digits until an invite between the two families is accepted, then in full.
 */
export interface ContactCard {
  /** Empty when only the relation is known. */
  personName: string;
  relation: ContactRelation;
  /** Their work, from the contact or the family details, when known. */
  work?: string;
  /** "+91 ***** ***21" before acceptance, "+91 98840 54321" after. */
  phoneText: string;
  /** True once an invite is accepted: the full number, and tap to call. */
  revealed: boolean;
  /** Only when revealed: the digits to dial. */
  dial?: string;
}

export type ContactRelation = 'father' | 'mother' | 'guardian';
