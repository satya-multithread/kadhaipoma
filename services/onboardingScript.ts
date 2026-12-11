import { SERVED_RELIGIONS, isServedReligion } from '@/services/community';
import type { Lang } from '@/state/language';
import type {
  FamilyDetails,
  FamilyType,
  FamilyValues,
  Diet,
  EmploymentType,
  FamilyStatus,
  Income,
  Gender,
  MaritalStatus,
  PartnerCaste,
  PartnerReligion,
  ProfileFor,
  Relationship,
  Siblings,
} from '@/types/domain';

/**
 * The onboarding bot's script: only the essentials for a good match (PLAN.md §1b).
 * Rule: only ask what a family would openly discuss — no questions on habits like smoking or drinking.
 *
 * Each step asks one thing and writes into OnboardingAnswers. Steps can be skipped (`when`), and the wording
 * adapts to who is filling it in: "Where do you work?" vs "Where does Meena work?".
 * Swapping in an LLM later only changes how questions are chosen and free text is parsed.
 */

export interface OnboardingAnswers {
  profileFor?: ProfileFor;
  guardianName?: string;
  relationship?: Relationship;
  fullName?: string;
  gender?: Gender;
  maritalStatus?: MaritalStatus;
  religion?: string;
  community?: string;
  subCaste?: string;
  partnerReligion?: PartnerReligion;
  partnerCaste?: PartnerCaste;
  partnerCastes?: string[];
  motherTongue?: string;
  languagesKnown?: string[];
  city?: string;
  /** Tapped from EDUCATION_LEVELS; `education` holds the degree they typed, or the level when they skipped. */
  educationLevel?: string;
  education?: string;
  employmentType?: EmploymentType;
  profession?: string;
  employer?: string;
  workCity?: string;
  heightCm?: number;
  diet?: Diet;
  /** Private: shown only to a family after an interest between them is accepted. Missing = "prefer not to say now". */
  income?: Income;
  /** Brothers and sisters. `brothers`/`sisters` are the counts asked first; `siblings` is filled in as they answer. */
  brothers?: number;
  sisters?: number;
  siblings?: Siblings;
  /** A typed answer that looked wrong once. Sending the same text again accepts it (see `softCheck`). */
  doubted?: string;
  /** Where the bride/groom lives now: country from a short list, and the state when it's India. */
  country?: string;
  state?: string;
  /** The "Not particular about my partner's community (Caste no bar)" tick under the community question. */
  casteNoBar?: boolean;
  /** A paragraph in their own words. */
  about?: string;
  fatherOccupation?: string;
  motherOccupation?: string;
  livesWithFamily?: boolean;
  familyCity?: string;
  familyStatus?: FamilyStatus;
}

export interface BotOption {
  label: string;
  value: string;
  /** A line under the option, e.g. what "Middle class" means. Shown when it's picked (or always, for disabled ones). */
  description?: string;
  /** Shown but can't be picked, e.g. "Coming soon". */
  disabled?: boolean;
  /** Heading the option sits under in a long list ('list' steps), e.g. "Engineering". */
  group?: string;
}

/** An error asks again; it may carry updated answers (e.g. remembering a doubted text for `softCheck`). */
type ApplyResult = { answers: OnboardingAnswers; shown?: string } | { error: string; answers?: OnboardingAnswers };

/**
 * Every question has English and Tamil wording (`lang`), because the sentence changes with who is answering
 * ("Where do you work?" / "நீங்கள் எங்கே வேலை செய்கிறீர்கள்?"). Fixed chip labels, placeholders and error lines
 * are English here and translated on screen through `constants/strings.ta.ts`.
 */
export interface BotStep {
  id: string;
  /**
   * single = tap one chip; multi = tap several then "Done"; text = type (chips are quick-fill suggestions);
   * list = pick one row from a long list, with search and headings, and "Other" to type one that isn't there.
   */
  input: 'single' | 'multi' | 'text' | 'list';
  /** 'list' steps: show a search box on top. */
  searchable?: boolean;
  /** 'list' steps: the last row, which opens a box to type an answer not in the list (saved as typed). */
  other?: { label: string; placeholder: string };
  /** A tick box under the options, e.g. "Not particular about my partner's community (Caste no bar)". */
  check?: {
    label: (a: OnboardingAnswers, lang: Lang) => string;
    get: (a: OnboardingAnswers) => boolean;
    set: (a: OnboardingAnswers, on: boolean) => OnboardingAnswers;
  };
  /** A short line under the question, e.g. why we ask about income. */
  hint?: (a: OnboardingAnswers, lang: Lang) => string | undefined;
  /** 'text' steps: a paragraph box instead of one line. */
  multiline?: boolean;
  maxLength?: number;
  /** 'single' steps: a tap picks (showing the option's description) and Continue moves on. */
  confirm?: boolean;
  ask: (a: OnboardingAnswers, lang: Lang) => string;
  options?: (a: OnboardingAnswers, lang: Lang) => BotOption[];
  /** For multi steps: chips selected when the step opens. */
  preselect?: (a: OnboardingAnswers) => string[];
  placeholder?: string;
  keyboard?: 'default' | 'number-pad';
  optional?: boolean;
  /** Skip the step when this returns false. */
  when?: (a: OnboardingAnswers) => boolean;
  apply: (a: OnboardingAnswers, value: string | string[], lang: Lang) => ApplyResult;
  /** Steps whose answers are cleared (and asked again) when this answer changes, e.g. elder/younger after a count. */
  resets?: string[];
  /**
   * A short, warm line shown in a card under the answer before they carry on (StepFlow), e.g. "Madurai, noted…".
   * Only for a few answers, so it stays a pleasant surprise. Never for anything a family may feel judged on
   * (marital status, religion, caste, height). No made-up numbers.
   */
  ack?: (a: OnboardingAnswers, lang: Lang) => string | undefined;
  /** The section it belongs to, shown above the question and as one dash of the progress bar (SEGMENTS). */
  segment?: SegmentId;
  /**
   * An answer that ends the flow here: StepFlow hands the answers to its `onStop` instead of moving on. Used for a
   * religion we don't serve yet (services/community.ts), so no profile is made.
   */
  stop?: (a: OnboardingAnswers) => boolean;
}

// ───────────── Sections ─────────────

/** Onboarding is grouped into short sections, one question per screen (components/StepFlow.tsx). */
export type SegmentId = 'start' | 'place' | 'about' | 'roots' | 'work' | 'profile' | 'family' | 'looking';

export const SEGMENTS: Record<SegmentId, { en: string; ta: string }> = {
  start: { en: 'Getting started', ta: 'தொடக்கம்' },
  place: { en: 'Where they live', ta: 'வசிக்கும் இடம்' },
  roots: { en: 'Community', ta: 'சமூகம்' },
  about: { en: 'Personal details', ta: 'தனிப்பட்ட விவரங்கள்' },
  work: { en: 'Studies and work', ta: 'படிப்பும் பணியும்' },
  profile: { en: 'About and verification', ta: 'அறிமுகமும் சரிபார்ப்பும்' },
  family: { en: 'Family', ta: 'குடும்பம்' },
  looking: { en: 'Looking for', ta: 'எதிர்பார்ப்பு' },
};

/**
 * Which section each question sits in. "Finish the profile" asks them section by section, in this order
 * (founder, 2026-12-11, after the competitor study: place, community, personal, work, about + verify, family).
 */
const SEGMENT_ORDER: SegmentId[] = ['start', 'place', 'roots', 'about', 'work', 'profile', 'family', 'looking'];
const SEGMENT_OF: Record<string, SegmentId> = {
  profileFor: 'start',
  guardianName: 'start',
  relationship: 'start',
  fullName: 'start',
  gender: 'start',
  maritalStatus: 'about',
  height: 'about',
  diet: 'about',
  // Asked at sign-up, before any profile exists: we serve Hindu families for now
  // (services/community.ts), so a family of another religion is told kindly before they fill anything else in.
  religion: 'start',
  // Right after religion at sign-up (founder, 2026-12-11). Finish asks it only for older profiles without one.
  motherTongue: 'start',
  motherTongueLate: 'roots',
  country: 'place',
  state: 'place',
  city: 'place',
  community: 'roots',
  subCaste: 'roots',
  partnerCaste: 'roots',
  partnerCastes: 'roots',
  languagesKnown: 'roots',
  brothers: 'family',
  brothersElder: 'family',
  sisters: 'family',
  sistersElder: 'family',
  fatherOccupation: 'family',
  motherOccupation: 'family',
  livesWithFamily: 'family',
  familyCity: 'family',
  familyStatus: 'family',
  about: 'profile',
  verify: 'profile',
  education: 'work',
  employmentType: 'work',
  employer: 'work',
  business: 'work',
  profession: 'work',
  workCity: 'work',
  income: 'work',
  partnerReligion: 'looking',
};

// ───────────── Wording helpers ─────────────

const isSelf = (a: OnboardingAnswers) => a.profileFor === 'self';
const first = (name?: string) => name?.trim().split(/\s+/)[0];
/** "you" / "Meena" / "your daughter" */
const who = (a: OnboardingAnswers) => (isSelf(a) ? 'you' : (first(a.fullName) ?? `your ${a.profileFor}`));
/** "do you" / "does Meena" */
const doesWho = (a: OnboardingAnswers) => (isSelf(a) ? 'do you' : `does ${who(a)}`);
/** "your" / "Meena's" */
const whose = (a: OnboardingAnswers) => (isSelf(a) ? 'your' : `${who(a)}’s`);

const TA_PROFILE_FOR: Record<ProfileFor, string> = {
  self: 'நீங்கள்',
  son: 'உங்கள் மகன்',
  daughter: 'உங்கள் மகள்',
  brother: 'உங்கள் சகோதரர்',
  sister: 'உங்கள் சகோதரி',
  relative: 'உங்கள் உறவினர்',
};
/** Tamil "your daughter's" etc., for the one question asked before the name is known. */
const TA_PROFILE_FOR_OF: Record<ProfileFor, string> = {
  self: 'உங்கள்',
  son: 'உங்கள் மகனின்',
  daughter: 'உங்கள் மகளின்',
  brother: 'உங்கள் சகோதரரின்',
  sister: 'உங்கள் சகோதரியின்',
  relative: 'உங்கள் உறவினரின்',
};
/** Tamil "Meena" / "your daughter" (third person; self questions are worded separately). */
const whoTa = (a: OnboardingAnswers) => first(a.fullName) ?? TA_PROFILE_FOR[a.profileFor ?? 'relative'];
/** Tamil "your" / "Meena's". A hyphenated -இன் works after any name. */
const whoseTa = (a: OnboardingAnswers) => (isSelf(a) ? 'உங்கள்' : `${whoTa(a)}-இன்`);
/** "meena’s" → "Meena’s" at the start of a sentence. */
const capital = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);
/** Pick the English or Tamil sentence. */
const say = (lang: Lang, en: string, ta: string) => (lang === 'ta' ? ta : en);

const opts = (...labels: string[]): BotOption[] => labels.map((l) => ({ label: l, value: l }));
const text = (v: string | string[]) => (Array.isArray(v) ? v.join(', ') : v).trim();

// ───────────── Checking typed answers ─────────────
// The bot can't understand everything people type, so it catches the common slips and asks again kindly.
// Hard checks (a name with digits) must be fixed; soft checks ("business" typed as education) are re-asked once,
// and sending the same text again accepts it, so an unusual but real answer is never blocked.

/** Letters in any script (Tamil included), spaces, dots, apostrophes and hyphens; at least two letters. */
const NAME_RE = /^[\p{L}\p{M}][\p{L}\p{M}\s.'’-]*$/u;
const hasTwoLetters = (v: string) => (v.match(/\p{L}/gu) ?? []).length >= 2;
const looksLikeName = (v: string) => NAME_RE.test(v) && hasTwoLetters(v);
/** A town or city: letters, spaces, dots, commas and hyphens, no digits. */
const looksLikePlace = (v: string) => /^[\p{L}\p{M}\s.,'’-]+$/u.test(v) && hasTwoLetters(v);
/** "na", "nil", "-", "test", "asdf"… */
const EMPTYISH = /^(n\/?a|nil|none|no|nothing|-+|\.+|test|xyz|abc|asdf|qwerty|ok|yes)$/i;
/** Words that describe work or money rather than a degree. */
const WORK_WORDS =
  /\b(business|shop|job|working|works|work|company|salary|self[\s-]?employed|employee|trader|trading|farmer|farming|agriculture|lakh|lakhs|rupees|rs)\b/i;

/** Ask again once when `doubtful`; the same text sent a second time is accepted. */
function softCheck(
  a: OnboardingAnswers,
  v: string,
  doubtful: boolean,
  error: string,
): { error: string; answers: OnboardingAnswers } | null {
  if (!doubtful || a.doubted === v) return null;
  return { error, answers: { ...a, doubted: v } };
}

export const EDUCATION_LEVELS = [
  '10th or below',
  '12th',
  'Diploma / ITI',
  'Bachelor’s degree',
  'Master’s degree',
  'Professional degree (MBBS, CA, Law)',
  'Doctorate (PhD)',
];

/** Salary bands, per month, for people working at a company or in government. */
export const MONTHLY_INCOME = [
  'Under ₹25,000 a month',
  '₹25,000 – 50,000 a month',
  '₹50,000 – 1 lakh a month',
  '₹1 – 2 lakh a month',
  'Above ₹2 lakh a month',
];

/** Income bands, per year, for business and self-employed. */
export const YEARLY_INCOME = [
  'Under ₹5 lakh a year',
  '₹5 – 10 lakh a year',
  '₹10 – 25 lakh a year',
  '₹25 – 50 lakh a year',
  'Above ₹50 lakh a year',
];

export const INCOME_LATER = 'Prefer not to say now';

/**
 * Yearly income bands (founder, 2026-12-11): one list for everyone, whatever the work, in the bands families use.
 * The older monthly/yearly lists above stay so profiles saved with them still read correctly.
 */
export const ANNUAL_INCOME = [
  'Up to ₹1 lakh a year',
  '₹1 – 2 lakh a year',
  '₹2 – 4 lakh a year',
  '₹4 – 7 lakh a year',
  '₹7 – 10 lakh a year',
  '₹10 – 15 lakh a year',
  '₹15 – 20 lakh a year',
  '₹20 – 30 lakh a year',
  '₹30 – 50 lakh a year',
  '₹50 – 75 lakh a year',
  '₹75 lakh – 1 crore a year',
  'Above ₹1 crore a year',
];

// ───────────── Pick lists (founder, 2026-12-11: pick, don't type; "Other" lets them type what's missing) ─────────────

/** Countries the bride/groom may live in: a short list, India first, then where Tamil families most often live. */
export const COUNTRIES = [
  'India', 'USA', 'UK', 'Canada', 'Australia', 'New Zealand', 'Singapore', 'Malaysia', 'UAE', 'Saudi Arabia',
  'Qatar', 'Kuwait', 'Oman', 'Bahrain', 'Sri Lanka', 'Germany',
];

/** Indian states and union territories, the southern ones first. */
export const INDIAN_STATES = [
  'Tamil Nadu', 'Karnataka', 'Kerala', 'Andhra Pradesh', 'Telangana', 'Puducherry', 'Maharashtra', 'Delhi',
  'Gujarat', 'West Bengal', 'Uttar Pradesh', 'Rajasthan', 'Madhya Pradesh', 'Punjab', 'Haryana', 'Odisha',
  'Bihar', 'Jharkhand', 'Chhattisgarh', 'Assam', 'Goa', 'Uttarakhand', 'Himachal Pradesh', 'Jammu and Kashmir',
  'Andaman and Nicobar Islands', 'Chandigarh', 'Other North-East state',
];

const CITIES_BY_STATE: Record<string, string[]> = {
  'Tamil Nadu': ['Chennai', 'Coimbatore', 'Madurai', 'Tiruchirappalli', 'Salem', 'Tirunelveli', 'Erode', 'Vellore'],
  Karnataka: ['Bengaluru', 'Mysuru', 'Mangaluru', 'Hubballi'],
  Kerala: ['Kochi', 'Thiruvananthapuram', 'Kozhikode', 'Thrissur'],
  'Andhra Pradesh': ['Visakhapatnam', 'Vijayawada', 'Tirupati', 'Guntur'],
  Telangana: ['Hyderabad', 'Warangal'],
  Puducherry: ['Puducherry', 'Karaikal'],
  Maharashtra: ['Mumbai', 'Pune', 'Nagpur'],
  Delhi: ['New Delhi'],
};

/**
 * Communities to pick from, Tamil ones first (from the most-used lists in matrimony apps), then other large
 * communities in India. Sub-community is typed. Anything missing goes in "Other", and we add it to the list later.
 */
const TAMIL_COMMUNITIES = [
  'Adi Dravida', 'Agamudayar', 'Arunthathiyar', 'Brahmin - Iyer', 'Brahmin - Iyengar', 'Chettiar',
  'Devar / Thevar / Mukkulathor', 'Devendra Kula Vellalar', 'Gounder', 'Kongu Vellala Gounder', 'Kulalar',
  'Mudaliar', 'Mudaliar - Sengunthar', 'Muthuraja', 'Nadar', 'Naicker', 'Naidu', 'Parkavakulam', 'Pillai',
  'Reddiar', 'Saurashtra', 'Udayar', 'Vanniyar / Vanniyakula Kshatriya', 'Vellalar', 'Vishwakarma / Viswabrahmin',
  'Yadav', 'Scheduled Caste (SC)', 'Scheduled Tribe (ST)',
];
const OTHER_COMMUNITIES = [
  'Agarwal', 'Arora', 'Baniya', 'Brahmin - Other', 'Bunt', 'Ezhava', 'Jat', 'Kamma', 'Kapu', 'Kayastha', 'Khatri',
  'Lingayat', 'Maratha', 'Nair', 'Rajput', 'Reddy', 'Vokkaliga',
];
export const COMMUNITIES = [...TAMIL_COMMUNITIES, ...OTHER_COMMUNITIES];

const COMMUNITY_SKIP = 'Rather not say';

/**
 * Highest education, grouped (from the competitor study, adapted). Each degree carries the level used by partner
 * preferences (EDUCATION_LEVELS), so they're asked one thing instead of two.
 */
const EDU: [group: string, level: string, degrees: string[]][] = [
  ['Engineering', 'Bachelor’s degree', ['B.E / B.Tech', 'B.Arch', 'B.Plan']],
  ['Engineering', 'Master’s degree', ['M.E / M.Tech', 'M.S (Engineering)', 'M.Arch', 'M.Plan']],
  ['Engineering', 'Diploma / ITI', ['Engineering diploma']],
  ['Computers', 'Bachelor’s degree', ['BCA', 'B.Sc (Computer Science / IT)']],
  ['Computers', 'Master’s degree', ['MCA', 'M.Sc (Computer Science / IT)']],
  ['Medicine and health', 'Professional degree (MBBS, CA, Law)', ['MBBS', 'MD / MS (Medicine)', 'BDS', 'MDS', 'BAMS', 'BHMS', 'BSMS (Siddha)', 'BVSc', 'Pharm.D']],
  ['Medicine and health', 'Bachelor’s degree', ['BPT (Physiotherapy)', 'B.Pharm', 'B.Sc Nursing']],
  ['Medicine and health', 'Master’s degree', ['M.Pharm', 'M.Sc Nursing', 'MPT']],
  ['Finance and management', 'Bachelor’s degree', ['B.Com', 'BBA']],
  ['Finance and management', 'Master’s degree', ['M.Com', 'MBA / PGDM']],
  ['Finance and management', 'Professional degree (MBBS, CA, Law)', ['CA', 'CS', 'ICWA / CMA', 'CFA']],
  ['Law', 'Professional degree (MBBS, CA, Law)', ['BL / LLB', 'B.A LLB', 'ML / LLM']],
  ['Arts and science', 'Bachelor’s degree', ['B.A', 'B.Sc', 'B.Ed', 'BFA', 'B.Des', 'BJMC', 'BSW', 'BHM (Hotel management)']],
  ['Arts and science', 'Master’s degree', ['M.A', 'M.Sc', 'M.Ed', 'MFA', 'M.Des', 'MJMC', 'MSW']],
  ['Doctorate', 'Doctorate (PhD)', ['Ph.D', 'M.Phil', 'D.Litt']],
  ['Diploma and school', 'Diploma / ITI', ['Diploma', 'ITI']],
  ['Diploma and school', '12th', ['12th / Higher secondary']],
  ['Diploma and school', '10th or below', ['10th or below']],
];
export const EDUCATION_OPTIONS: BotOption[] = (() => {
  const groups = [...new Set(EDU.map(([g]) => g))];
  return groups.flatMap((g) => EDU.filter(([x]) => x === g).flatMap(([, , ds]) => ds.map((d) => ({ label: d, value: d, group: g }))));
})();
/** The level for a degree from the list; typed ones ("Other") count as a bachelor's degree until we sort them. */
export function educationLevelOf(degree: string): string {
  return EDU.find(([, , ds]) => ds.includes(degree))?.[1] ?? 'Bachelor’s degree';
}

/** Heights from 4′5″ to 7′0″, one per inch, to pick instead of typing. */
export const HEIGHT_OPTIONS: BotOption[] = Array.from({ length: 31 }, (_, i) => {
  const inches = 53 + i;
  const cm = Math.round(inches * 2.54);
  return { label: `${Math.floor(inches / 12)} ft ${inches % 12} in · ${cm} cm`, value: String(cm) };
});

export const FATHER_OPTIONS = ['Employed', 'Business', 'Professional (doctor, lawyer…)', 'Retired', 'Not working', 'Passed away'];
export const MOTHER_OPTIONS = ['Homemaker', 'Employed', 'Business', 'Professional (doctor, lawyer…)', 'Retired', 'Passed away'];

/** Family's financial status, each with a plain description shown when picked. */
export const FAMILY_STATUS: Record<FamilyStatus, { en: string; ta: string; descEn: string; descTa: string }> = {
  affluent: {
    en: 'Affluent',
    ta: 'வசதியான குடும்பம்',
    descEn: 'Family runs a large business or has senior professionals, owns significant property, family income above ₹50 lakh a year.',
    descTa: 'பெரிய தொழில் அல்லது உயர் பதவியில் உள்ளவர்கள், கணிசமான சொத்துகள், ஆண்டு குடும்ப வருமானம் ₹50 லட்சத்துக்கு மேல்.',
  },
  upper_middle: {
    en: 'Upper middle class',
    ta: 'உயர் நடுத்தரக் குடும்பம்',
    descEn: 'Own house and other assets, comfortable savings, family income about ₹20 – 50 lakh a year.',
    descTa: 'சொந்த வீடு மற்றும் பிற சொத்துகள், நல்ல சேமிப்பு, ஆண்டு குடும்ப வருமானம் சுமார் ₹20 – 50 லட்சம்.',
  },
  middle: {
    en: 'Middle class',
    ta: 'நடுத்தரக் குடும்பம்',
    descEn: 'Steady jobs or business, own or rented house, family income about ₹7 – 20 lakh a year.',
    descTa: 'நிலையான வேலை அல்லது தொழில், சொந்த அல்லது வாடகை வீடு, ஆண்டு குடும்ப வருமானம் சுமார் ₹7 – 20 லட்சம்.',
  },
  modest: {
    en: 'Simple and modest',
    ta: 'எளிய குடும்பம்',
    descEn: 'A simple, hard-working family, family income below ₹7 lakh a year.',
    descTa: 'எளிமையான, உழைக்கும் குடும்பம், ஆண்டு குடும்ப வருமானம் ₹7 லட்சத்துக்குக் கீழ்.',
  },
};

export const LANGUAGES = [
  'Tamil', 'Telugu', 'Kannada', 'Malayalam', 'Hindi', 'English', 'Marathi', 'Bengali', 'Gujarati', 'Urdu', 'Punjabi', 'Odia',
];

export const RELIGIONS = ['Hindu', 'Christian', 'Muslim', 'Jain', 'Sikh', 'Buddhist', 'Other'];

const PROFILE_FOR: Record<ProfileFor, { label: string; gender?: Gender; relationship?: Relationship }> = {
  self: { label: 'Myself' },
  son: { label: 'My son', gender: 'male' },
  daughter: { label: 'My daughter', gender: 'female' },
  brother: { label: 'My brother', gender: 'male', relationship: 'sibling' },
  sister: { label: 'My sister', gender: 'female', relationship: 'sibling' },
  relative: { label: 'A relative', relationship: 'relative' },
};

/** "Myself", "My daughter"… for who a profile is for. */
export const profileForLabel = (pf: ProfileFor): string => PROFILE_FOR[pf].label;

export const MARITAL: Record<MaritalStatus, string> = {
  never_married: 'Never married',
  divorced: 'Divorced',
  widowed: 'Widowed',
  awaiting_divorce: 'Awaiting divorce',
};

export const EMPLOYMENT: Record<EmploymentType, string> = {
  private: 'Private company',
  government: 'Government / Public sector',
  defence: 'Defence / Civil services',
  business: 'Business / Self-employed',
  self_employed: 'Self-employed',
  not_working: 'Not working',
  student: 'Student',
};
/** The sectors offered now ('self_employed' is folded into 'business'). */
export const SECTORS: EmploymentType[] = ['private', 'government', 'defence', 'business', 'not_working', 'student'];
const isWorking = (a: OnboardingAnswers) => !!a.employmentType && a.employmentType !== 'not_working' && a.employmentType !== 'student';

export const DIET: Record<Diet, string> = {
  vegetarian: 'Vegetarian',
  eggetarian: 'Eggetarian',
  non_vegetarian: 'Non-vegetarian',
  vegan: 'Vegan',
};

/**
 * "Hindu only" / "Any of Hindu, Jain, Sikh, Buddhist", worded around their own religion. "Any" now means any of
 * the religions we serve (services/community.ts).
 */
export function partnerReligionLabels(religion?: string, lang: Lang = 'en'): Record<PartnerReligion, string> {
  const named = religion && religion !== 'Other';
  if (lang === 'ta') {
    return { same: named ? `${TA_RELIGION[religion] ?? religion} மட்டும்` : 'அதே மதம் மட்டும்', any: 'இந்து, ஜைன, சீக்கிய, பௌத்தம்: எதுவும் சரி' };
  }
  return { same: named ? `${religion} only` : 'Same religion only', any: 'Any of Hindu, Jain, Sikh, Buddhist' };
}

const TA_RELIGION: Record<string, string> = {
  Hindu: 'இந்து',
  Christian: 'கிறிஸ்தவர்',
  Muslim: 'முஸ்லிம்',
  Jain: 'ஜைனர்',
  Sikh: 'சீக்கியர்',
  Buddhist: 'பௌத்தர்',
};

/** "Mudaliar only" / "Caste no bar" / "A few castes". */
export function partnerCasteLabels(community?: string, lang: Lang = 'en'): Record<PartnerCaste, string> {
  if (lang === 'ta') {
    return { same: community ? `${community} மட்டும்` : 'அதே சாதி மட்டும்', any: 'சாதி தடையில்லை', chosen: 'சில சாதிகள்' };
  }
  return { same: community ? `${community} only` : 'Same caste only', any: 'Caste no bar', chosen: 'A few castes' };
}

/** "Mudaliar, Pillai, Chettiar" → ["Mudaliar", "Pillai", "Chettiar"], without repeats. */
export function splitCastes(raw: string): string[] {
  const seen = new Set<string>();
  return raw
    .split(/[,\n]/)
    .map((x) => x.trim())
    .filter((x) => x && !seen.has(x.toLowerCase()) && seen.add(x.toLowerCase()));
}

/** One line for the profile: "Hindu only · Mudaliar, Pillai" or "Any religion · Caste no bar". */
export function describePartnerPreference(
  p: {
    religion?: string;
    community?: string;
    partnerReligion?: PartnerReligion;
    partnerCaste?: PartnerCaste;
    partnerCastes?: string[];
  },
  lang: Lang = 'en',
): string {
  const religion = partnerReligionLabels(p.religion, lang)[p.partnerReligion ?? 'any'];
  if (!p.community) return religion;
  const caste =
    p.partnerCaste === 'chosen'
      ? [p.community, ...(p.partnerCastes ?? [])].join(', ')
      : partnerCasteLabels(p.community, lang)[p.partnerCaste ?? 'any'];
  return `${religion} · ${caste}`;
}

const fromRecord = <K extends string>(r: Record<K, string>): BotOption[] =>
  (Object.keys(r) as K[]).map((k) => ({ label: r[k], value: k }));

/** Accepts 5'6", 5'6, 5 6, 5.6 ft, 168, 168cm. Returns centimetres or null. */
export function parseHeight(raw: string): number | null {
  const s = raw.toLowerCase().replace(/\s+/g, ' ').trim();
  const cm = s.match(/^(\d{3})\s*(cm)?$/);
  if (cm) return Number(cm[1]);
  // iOS "smart punctuation" turns ' and " into ’ ” (or ′ ″), so accept those too.
  const ftIn = s.match(/^(\d)\s*(?:'|’|′|ft|feet|\.|\s)\s*(\d{1,2})?\s*(?:"|”|″|''|’’|in|inch|inches)?$/);
  if (ftIn) return Math.round(Number(ftIn[1]) * 30.48 + Number(ftIn[2] ?? 0) * 2.54);
  return null;
}

export function formatHeight(cm: number) {
  const inches = Math.round(cm / 2.54);
  return `${Math.floor(inches / 12)}′${inches % 12}″ (${cm} cm)`;
}

// ───────────── The script ─────────────

export const BOT_INTRO = (lang: Lang) =>
  lang === 'ta'
    ? [
        'வணக்கம்! 🙏 சுயவிவரத்தை அமைக்க நான் உதவுகிறேன்.',
        'தொடங்க சில கேள்விகள் மட்டும். சுமார் இரண்டு நிமிடங்களில் வரன்களைப் பார்க்கலாம்; மற்றவை பிறகு.',
      ]
    : [
        'Vanakkam! 🙏 I’ll help set up the profile.',
        'Just a few quick questions to start. You’ll see matches in about two minutes, and the rest can wait.',
      ];

export const BOT_OUTRO = (lang: Lang) =>
  lang === 'ta'
    ? ['நன்றி! 🎉', 'அடுத்து, ஜாதகத்துக்கான துல்லியமான பிறப்பு விவரங்கள்.']
    : [
        'Thank you! 🎉',
        'Next come the exact birth details for the horoscope.',
      ];

/** Opening lines for "Finish the profile", asked before the first interest or wedding scan. */
export const FINISH_INTRO = (a: OnboardingAnswers, lang: Lang) =>
  lang === 'ta'
    ? [
        isSelf(a) || !a.fullName
          ? 'இன்னும் சில கேள்விகள். மற்ற குடும்பங்கள் சம்மதிப்பதற்கு முன் அடிப்படை விவரங்களைத் தெரிந்துகொள்ள இவை உதவும்.'
          : `${whoTa(a)} பற்றி இன்னும் சில கேள்விகள். மற்ற குடும்பங்கள் சம்மதிப்பதற்கு முன் அடிப்படை விவரங்களைத் தெரிந்துகொள்ள இவை உதவும்.`,
        'சுமார் மூன்று நிமிடங்கள் ஆகும்.',
      ]
    : [
        isSelf(a) || !a.fullName
          ? 'A few more questions, so other families know the basics before they say yes.'
          : `A few more questions about ${who(a)}, so other families know the basics before they say yes.`,
        'It takes about three minutes.',
      ];

export const FINISH_OUTRO = (lang: Lang) =>
  lang === 'ta'
    ? [
        'நன்றி. குடும்பங்கள் முதலில் கேட்கும் அனைத்தும் இப்போது உள்ளன. 🎉',
        'கடைசியாக, விருப்பங்களுக்கான ஒரு சிறிய பக்கம். வரனுடன் உங்களுக்குப் பொதுவானவற்றைக் காட்ட இது உதவும்.',
      ]
    : [
        'Thank you, that’s everything families usually ask first. 🎉',
        'Last, a quick screen of what they enjoy, to show what you have in common with a match.',
      ];

// ───────────── Siblings ─────────────

const NO_SIBLINGS: Siblings = { elderBrothers: 0, youngerBrothers: 0, elderSisters: 0, youngerSisters: 0 };
const COUNT_CHIPS: BotOption[] = [
  { label: '0', value: '0' },
  { label: '1', value: '1' },
  { label: '2', value: '2' },
  { label: '3', value: '3' },
  { label: '4+', value: '4' },
];
const himHer = (a: OnboardingAnswers) => (isSelf(a) ? 'you' : a.gender === 'female' ? 'her' : 'him');

/**
 * "1 elder brother, 2 younger sisters" / "1 அண்ணன், 2 தங்கைகள்". Tamil has one word for each: அண்ணன் (elder
 * brother), தம்பி (younger brother), அக்கா (elder sister), தங்கை (younger sister).
 */
export function describeSiblings(s: Siblings | undefined, lang: Lang = 'en'): string | undefined {
  if (!s) return undefined;
  const parts: [number, string, string, string, string][] = [
    [s.elderBrothers, 'elder brother', 'elder brothers', 'அண்ணன்', 'அண்ணன்கள்'],
    [s.youngerBrothers, 'younger brother', 'younger brothers', 'தம்பி', 'தம்பிகள்'],
    [s.elderSisters, 'elder sister', 'elder sisters', 'அக்கா', 'அக்காக்கள்'],
    [s.youngerSisters, 'younger sister', 'younger sisters', 'தங்கை', 'தங்கைகள்'],
  ];
  const out = parts
    .filter(([n]) => n > 0)
    .map(([n, one, many, taOne, taMany]) => `${n} ${lang === 'ta' ? (n === 1 ? taOne : taMany) : n === 1 ? one : many}`);
  if (out.length === 0) return lang === 'ta' ? 'உடன்பிறந்தவர்கள் இல்லை' : 'No siblings';
  return out.join(', ');
}

/** The count question for brothers or sisters; the elder/younger question follows only when the count is above 0. */
function siblingSteps(kind: 'brothers' | 'sisters'): BotStep[] {
  const brothers = kind === 'brothers';
  const countKey = kind;
  const elderKey = brothers ? 'elderBrothers' : 'elderSisters';
  const youngerKey = brothers ? 'youngerBrothers' : 'youngerSisters';
  const taWord = brothers ? 'சகோதரர்கள்' : 'சகோதரிகள்';
  const taElder = brothers ? 'அண்ணன்கள்' : 'அக்காக்கள்';
  const elderId = `${kind}Elder`;
  const withCounts = (a: OnboardingAnswers, elder: number | undefined, total: number): OnboardingAnswers => ({
    ...a,
    [countKey]: total,
    siblings:
      elder === undefined
        ? a.siblings
        : { ...NO_SIBLINGS, ...a.siblings, [elderKey]: elder, [youngerKey]: total - elder },
  });
  return [
    {
      id: kind,
      input: 'single',
      resets: [elderId],
      ask: (a, lang) =>
        isSelf(a)
          ? say(lang, `How many ${kind} do you have?`, `உங்களுக்கு எத்தனை ${taWord}?`)
          : say(lang, `How many ${kind} does ${who(a)} have?`, `${whoTa(a)}-க்கு எத்தனை ${taWord}?`),
      options: () => COUNT_CHIPS,
      apply: (a, v) => {
        const n = Number(text(v));
        // 0 needs no follow-up; otherwise the elder/younger split comes next.
        return { answers: withCounts({ ...a, siblings: { ...NO_SIBLINGS, ...a.siblings, [elderKey]: 0, [youngerKey]: 0 } }, n === 0 ? 0 : undefined, n), shown: n >= 4 ? '4+' : String(n) };
      },
    },
    {
      id: elderId,
      input: 'single',
      when: (a) => (a[countKey] ?? 0) > 0,
      ask: (a, lang) => {
        const n = a[countKey] ?? 0;
        if (n === 1) {
          const one = brothers ? 'brother' : 'sister';
          return isSelf(a)
            ? say(lang, `Is your ${one} elder or younger than you?`, brothers ? 'அவர் அண்ணனா, தம்பியா?' : 'அவர் அக்காவா, தங்கையா?')
            : say(lang, `Is ${whose(a)} ${one} elder or younger than ${himHer(a)}?`, brothers ? `${whoTa(a)}-இன் சகோதரர் அண்ணனா, தம்பியா?` : `${whoTa(a)}-இன் சகோதரி அக்காவா, தங்கையா?`);
        }
        return say(lang, `How many of them are elder than ${himHer(a)}?`, `அவர்களில் எத்தனை பேர் ${taElder}?`);
      },
      options: (a) => {
        const n = a[countKey] ?? 0;
        if (n === 1) {
          return brothers
            ? [{ label: 'Elder brother', value: '1' }, { label: 'Younger brother', value: '0' }]
            : [{ label: 'Elder sister', value: '1' }, { label: 'Younger sister', value: '0' }];
        }
        return Array.from({ length: n + 1 }, (_, i) => ({ label: String(i), value: String(i) }));
      },
      apply: (a, v, lang) => {
        const n = a[countKey] ?? 0;
        const elder = Math.min(Number(text(v)), n);
        const next = withCounts(a, elder, n);
        return { answers: next, shown: describeSiblings(next.siblings && { ...NO_SIBLINGS, [elderKey]: elder, [youngerKey]: n - elder }, lang) };
      },
    },
  ];
}

const ALL_STEPS: BotStep[] = [
  {
    id: 'profileFor',
    input: 'single',
    ask: (_a, lang) => say(lang, 'First, who is this profile for?', 'முதலில், இந்த சுயவிவரம் யாருக்காக?'),
    options: () => (Object.keys(PROFILE_FOR) as ProfileFor[]).map((k) => ({ label: PROFILE_FOR[k].label, value: k })),
    apply: (a, v) => {
      const pf = v as ProfileFor;
      const meta = PROFILE_FOR[pf];
      const before = a.profileFor ? PROFILE_FOR[a.profileFor] : undefined;
      // Picking the same answer again keeps what was given after it. "Myself" carries no gender, so it used to wipe
      // the gender already chosen while that question stayed marked as answered: sign-up then failed with
      // "Something was missed" (founder's test, 2026-12-11).
      if (pf === a.profileFor) return { answers: a, shown: meta.label };
      return {
        answers: {
          ...a,
          profileFor: pf,
          // Gender comes from son/daughter/brother/sister; otherwise keep one they chose themselves.
          gender: meta.gender ?? (before?.gender ? undefined : a.gender),
          relationship: meta.relationship,
          guardianName: pf === 'self' ? undefined : a.guardianName,
        },
        shown: meta.label,
      };
    },
    // A different answer asks these again (the flow only re-asks a question that's no longer marked answered).
    resets: ['gender', 'relationship', 'guardianName'],
    ack: (a, lang) =>
      isSelf(a)
        ? say(lang, 'Lovely — let’s set up your profile.', 'நல்லது, உங்கள் சுயவிவரத்தை அமைப்போம்.')
        : say(
            lang,
            'Wonderful — families finding families is what we’re here for.',
            'அருமை. குடும்பங்கள் குடும்பங்களைக் கண்டடைய உதவுவதே எங்கள் நோக்கம்.',
          ),
  },
  {
    id: 'guardianName',
    input: 'text',
    when: (a) => !isSelf(a),
    ask: (_a, lang) => say(lang, 'And what’s your name?', 'உங்கள் பெயர் என்ன?'),
    placeholder: 'Your name',
    apply: (a, v) =>
      looksLikeName(text(v))
        ? { answers: { ...a, guardianName: text(v) } }
        : { error: 'Please type a name using letters only, like Ramesh Kumar.' },
    ack: (a, lang) =>
      say(lang, `Nice to meet you, ${first(a.guardianName)}!`, `${first(a.guardianName)}, உங்களைச் சந்தித்ததில் மகிழ்ச்சி!`),
  },
  {
    id: 'relationship',
    input: 'single',
    when: (a) => a.profileFor === 'son' || a.profileFor === 'daughter',
    ask: (_a, lang) => say(lang, 'Are you the father or the mother?', 'நீங்கள் தந்தையா, தாயா?'),
    options: () => [
      { label: 'Father', value: 'father' },
      { label: 'Mother', value: 'mother' },
      { label: 'Guardian', value: 'other' },
    ],
    apply: (a, v) => ({ answers: { ...a, relationship: v as Relationship } }),
  },
  {
    id: 'fullName',
    input: 'text',
    ask: (a, lang) =>
      isSelf(a)
        ? say(lang, 'What’s your full name?', 'உங்கள் முழுப் பெயர் என்ன?')
        : say(lang, `What’s your ${a.profileFor}’s full name?`, `${TA_PROFILE_FOR_OF[a.profileFor ?? 'relative']} முழுப் பெயர் என்ன?`),
    placeholder: 'Full name',
    apply: (a, v) =>
      looksLikeName(text(v))
        ? { answers: { ...a, fullName: text(v) } }
        : { error: 'Please type the full name using letters only, like Divya Ramesh.' },
    ack: (a, lang) =>
      isSelf(a)
        ? say(lang, `Nice to meet you, ${first(a.fullName)}!`, `${first(a.fullName)}, உங்களைச் சந்தித்ததில் மகிழ்ச்சி!`)
        : undefined,
  },
  {
    id: 'gender',
    input: 'single',
    when: (a) => !a.gender,
    ask: (a, lang) =>
      isSelf(a) ? say(lang, 'Gender', 'பாலினம்') : say(lang, `${whose(a)} gender`, `${whoseTa(a)} பாலினம்`),
    // Plain gender (founder, 2026-12-07): "bride or groom" was misread as who they're looking for. The feed shows the opposite gender.
    options: () => [
      { label: 'Male', value: 'male' },
      { label: 'Female', value: 'female' },
    ],
    apply: (a, v) => ({ answers: { ...a, gender: v as Gender } }),
  },
  {
    id: 'maritalStatus',
    input: 'single',
    ask: (a, lang) => say(lang, `What’s ${whose(a)} marital status?`, `${whoseTa(a)} திருமண நிலை என்ன?`),
    options: () => fromRecord(MARITAL),
    apply: (a, v) => ({ answers: { ...a, maritalStatus: v as MaritalStatus }, shown: MARITAL[v as MaritalStatus] }),
  },
  {
    id: 'religion',
    input: 'single',
    ask: (a, lang) => say(lang, `${isSelf(a) ? 'Your' : capital(whose(a))} religion`, `${whoseTa(a)} மதம்`),
    // Only the religions we serve are offered (Hindu for now), so nobody can pick their way to a dead end.
    options: () => opts(...SERVED_RELIGIONS),
    apply: (a, v) => ({ answers: { ...a, religion: text(v) } }),
    stop: (a) => !isServedReligion(a.religion),
  },
  {
    id: 'motherTongue',
    input: 'single',
    ask: (a, lang) =>
      isSelf(a)
        ? say(lang, 'What’s your mother tongue?', 'உங்கள் தாய்மொழி என்ன?')
        : say(lang, `What’s ${whose(a)} mother tongue?`, `${whoseTa(a)} தாய்மொழி என்ன?`),
    options: () => opts(...LANGUAGES.filter((l) => l !== 'English'), 'Other'),
    apply: (a, v) => ({ answers: { ...a, motherTongue: text(v) } }),
    // Horoscope screens are in Tamil by default (founder, 2026-12-11); other languages are coming.
    ack: (a, lang) =>
      a.motherTongue && a.motherTongue !== 'Tamil'
        ? say(
            lang,
            'Horoscope charts and details are shown in Tamil by default. We’re launching soon in your language; for now, switch the horoscope to English any time if Tamil is hard to read.',
            'ஜாதகக் கட்டங்களும் விவரங்களும் இயல்பாகத் தமிழில் காட்டப்படும். விரைவில் உங்கள் மொழியிலும் வருகிறோம்; அதுவரை தமிழ் படிக்கச் சிரமமாக இருந்தால் ஜாதகத்தை எப்போது வேண்டுமானாலும் ஆங்கிலத்துக்கு மாற்றலாம்.',
          )
        : undefined,
  },
  {
    id: 'community',
    input: 'list',
    searchable: true,
    ask: (a, lang) => say(lang, `${isSelf(a) ? 'Your' : capital(whose(a))} community`, `${whoseTa(a)} சமூகம்`),
    options: () => [...opts(...COMMUNITIES), { label: COMMUNITY_SKIP, value: COMMUNITY_SKIP }],
    other: { label: 'Other community', placeholder: 'Community name' },
    check: {
      label: (_a, lang) =>
        say(lang, 'Not particular about my partner’s community (Caste no bar)', 'வரனின் சமூகம் முக்கியமில்லை (சாதி தடையில்லை)'),
      get: (a) => !!a.casteNoBar,
      set: (a, on) => ({ ...a, casteNoBar: on, partnerCaste: on ? 'any' : a.partnerCaste === 'any' ? undefined : a.partnerCaste }),
    },
    apply: (a, v) => {
      const c = text(v);
      if (c === COMMUNITY_SKIP) return { answers: { ...a, community: undefined, subCaste: undefined, partnerCaste: 'any' }, shown: c };
      if (c.length < 2 || EMPTYISH.test(c)) return { error: 'Please type the community name, or pick one from the list.' };
      return { answers: { ...a, community: c, partnerCaste: a.casteNoBar ? 'any' : a.partnerCaste } };
    },
  },
  {
    id: 'subCaste',
    input: 'text',
    optional: true,
    when: (a) => !!a.community,
    ask: (_a, lang) =>
      say(lang, 'Sub-community, if your family goes by one? Type it, or skip.', 'உட்பிரிவு ஏதேனும் உண்டா? தட்டச்சு செய்யவும், அல்லது தவிர்க்கவும்.'),
    placeholder: 'e.g. Thondaimandala, Vadama…',
    apply: (a, v) => ({ answers: { ...a, subCaste: text(v) || undefined } }),
  },
  {
    id: 'partnerReligion',
    input: 'single',
    // With one religion served there's nothing to choose (finish-profile starts it at 'same').
    when: () => SERVED_RELIGIONS.length > 1,
    ask: (a, lang) =>
      say(
        lang,
        `Should ${whose(a)} matches be from the same religion only, or is any religion fine?`,
        `${whoseTa(a)} வரன்கள் அதே மதத்தைச் சேர்ந்தவர்களாக மட்டும் இருக்க வேண்டுமா, அல்லது எந்த மதமும் சரியா?`,
      ),
    options: (a, lang) => fromRecord(partnerReligionLabels(a.religion, lang)),
    apply: (a, v, lang) => ({
      answers: { ...a, partnerReligion: v as PartnerReligion },
      shown: partnerReligionLabels(a.religion, lang)[v as PartnerReligion],
    }),
  },
  {
    id: 'partnerCaste',
    input: 'single',
    when: (a) => !!a.community && !a.casteNoBar,
    ask: (a, lang) =>
      say(
        lang,
        `For matches: only ${a.community}, or a few communities you’re open to?`,
        `வரன்களுக்கு: ${a.community} மட்டுமா, அல்லது சில சமூகங்களுமா?`,
      ),
    options: (a, lang) => {
      const l = partnerCasteLabels(a.community, lang);
      return [{ label: l.same, value: 'same' }, { label: l.chosen, value: 'chosen' }];
    },
    apply: (a, v, lang) => ({
      answers: { ...a, partnerCaste: v as PartnerCaste, partnerCastes: v === 'chosen' ? a.partnerCastes : undefined },
      shown: partnerCasteLabels(a.community, lang)[v as PartnerCaste],
    }),
    ack: (a, lang) =>
      a.partnerCaste === 'any'
        ? say(lang, 'An open door. More families will show up in the matches.', 'திறந்த மனம். இன்னும் பல குடும்பங்கள் வரன்களில் தோன்றும்.')
        : undefined,
  },
  {
    id: 'partnerCastes',
    input: 'text',
    when: (a) => a.partnerCaste === 'chosen',
    ask: (a, lang) =>
      say(
        lang,
        `Which castes besides ${a.community}? Separate them with commas.`,
        `${a.community} தவிர வேறு எந்தச் சாதிகள்? காற்புள்ளியால் பிரிக்கவும்.`,
      ),
    placeholder: 'e.g. Pillai, Chettiar',
    apply: (a, v) => {
      const list = splitCastes(text(v)).filter((c) => c.toLowerCase() !== a.community?.toLowerCase());
      return list.length === 0
        ? { error: 'Name at least one other caste, separated by commas.' }
        : { answers: { ...a, partnerCastes: list }, shown: list.join(', ') };
    },
  },
  {
    id: 'languagesKnown',
    input: 'multi',
    ask: (a, lang) =>
      isSelf(a)
        ? say(lang, 'Which languages do you speak? Tap all that apply.', 'நீங்கள் எந்த மொழிகள் பேசுவீர்கள்? பொருந்தும் அனைத்தையும் தட்டவும்.')
        : say(
            lang,
            `Which languages ${doesWho(a)} speak? Tap all that apply.`,
            `${whoTa(a)} எந்த மொழிகள் பேசுவார்? பொருந்தும் அனைத்தையும் தட்டவும்.`,
          ),
    options: () => opts(...LANGUAGES),
    preselect: (a) => (a.motherTongue && LANGUAGES.includes(a.motherTongue) ? [a.motherTongue] : []),
    apply: (a, v) => {
      const list = Array.isArray(v) ? v : [v];
      return list.length === 0 ? { error: 'Pick at least one language.' } : { answers: { ...a, languagesKnown: list } };
    },
    ack: (a, lang) => {
      const n = a.languagesKnown?.length ?? 0;
      if (n < 2) return undefined;
      return say(lang, `${n} languages. Families notice a detail like that.`, `${n} மொழிகள். குடும்பங்கள் கவனிக்கும் அழகான சிறப்பு இது.`);
    },
  },
  {
    id: 'country',
    input: 'list',
    ask: (a, lang) =>
      isSelf(a)
        ? say(lang, 'Which country do you live in now?', 'நீங்கள் இப்போது எந்த நாட்டில் வசிக்கிறீர்கள்?')
        : say(lang, `Which country ${doesWho(a)} live in now?`, `${whoTa(a)} இப்போது எந்த நாட்டில் வசிக்கிறார்?`),
    hint: (a, lang) =>
      isSelf(a)
        ? undefined
        : say(lang, 'Where the bride or groom lives, even if the family is in India.', 'குடும்பம் இந்தியாவில் இருந்தாலும், மணமகன் அல்லது மணமகள் வசிக்கும் இடம்.'),
    options: () => opts(...COUNTRIES),
    other: { label: 'Another country', placeholder: 'Country' },
    resets: ['state', 'city'],
    apply: (a, v) =>
      looksLikePlace(text(v))
        ? { answers: { ...a, country: text(v), state: text(v) === 'India' ? a.state : undefined } }
        : { error: 'Please type the name of a country.' },
  },
  {
    id: 'state',
    input: 'list',
    searchable: true,
    when: (a) => a.country === 'India',
    ask: (_a, lang) => say(lang, 'Which state?', 'எந்த மாநிலம்?'),
    options: () => opts(...INDIAN_STATES),
    resets: ['city'],
    apply: (a, v) => ({ answers: { ...a, state: text(v) } }),
  },
  {
    id: 'city',
    input: 'text',
    ask: (a, lang) =>
      isSelf(a)
        ? say(lang, 'Which city do you live in?', 'நீங்கள் எந்த ஊரில் வசிக்கிறீர்கள்?')
        : say(lang, `Which city ${doesWho(a)} live in?`, `${whoTa(a)} எந்த ஊரில் வசிக்கிறார்?`),
    placeholder: 'City',
    options: (a) => opts(...(a.country === 'India' ? (CITIES_BY_STATE[a.state ?? ''] ?? []) : [])),
    apply: (a, v) =>
      looksLikePlace(text(v)) ? { answers: { ...a, city: text(v) } } : { error: 'Please type the name of a town or city.' },
    ack: (a, lang) =>
      a.city
        ? say(
            lang,
            `${a.city}, noted. Sort matches by Nearest any time to see families close to home.`,
            `${a.city}, குறித்துக்கொண்டோம். அருகிலுள்ள குடும்பங்களைப் பார்க்க வரன்களை “அருகில்” என்று வரிசைப்படுத்தலாம்.`,
          )
        : undefined,
  },
  {
    id: 'education',
    input: 'list',
    searchable: true,
    ask: (a, lang) => say(lang, `What’s ${whose(a)} highest education?`, `${whoseTa(a)} உயர் கல்வித் தகுதி என்ன?`),
    options: () => EDUCATION_OPTIONS,
    other: { label: 'Other degree or course', placeholder: 'e.g. B.Sc Agriculture' },
    apply: (a, v) => {
      const typed = text(v);
      if (typed.length < 2 || EMPTYISH.test(typed) || /^\d+$/.test(typed)) {
        return { error: 'Please pick the degree from the list, or type it under Other.' };
      }
      const doubt = softCheck(
        a,
        typed,
        WORK_WORDS.test(typed),
        'That sounds like work rather than a degree. We ask about work next. Which course did they study? If this really is the course, send it again.',
      );
      return doubt ?? { answers: { ...a, education: typed, educationLevel: educationLevelOf(typed), doubted: undefined } };
    },
    ack: (_a, lang) =>
      say(
        lang,
        'Education is one of the first things families look at, so it’s good to have it on the profile.',
        'பெரும்பாலான குடும்பங்கள் முதலில் பார்ப்பது கல்வியைத்தான். இது சுயவிவரத்தில் இருப்பது நல்லது.',
      ),
  },
  {
    id: 'employmentType',
    input: 'single',
    ask: (a, lang) =>
      isSelf(a)
        ? say(lang, 'Which sector do you work in?', 'நீங்கள் எந்தத் துறையில் பணிபுரிகிறீர்கள்?')
        : say(lang, `Which sector ${doesWho(a)} work in?`, `${whoTa(a)} எந்தத் துறையில் பணிபுரிகிறார்?`),
    options: () => SECTORS.map((k) => ({ label: EMPLOYMENT[k], value: k })),
    apply: (a, v) => ({ answers: { ...a, employmentType: v as EmploymentType }, shown: EMPLOYMENT[v as EmploymentType] }),
  },
  {
    id: 'employer',
    input: 'text',
    when: (a) => a.employmentType === 'private' || a.employmentType === 'government' || a.employmentType === 'defence',
    ask: (a, lang) =>
      a.employmentType === 'government' || a.employmentType === 'defence'
        ? say(lang, 'Which department or organisation?', 'எந்தத் துறை அல்லது நிறுவனம்?')
        : say(lang, 'Which company?', 'எந்த நிறுவனம்?'),
    placeholder: 'Company / organisation name',
    apply: (a, v) =>
      text(v).length < 2 || EMPTYISH.test(text(v))
        ? { error: 'Please type the name of the company or organisation.' }
        : { answers: { ...a, employer: text(v) } },
  },
  {
    id: 'business',
    input: 'text',
    optional: true,
    when: (a) => a.employmentType === 'business' || a.employmentType === 'self_employed',
    ask: (_a, lang) => say(lang, 'What’s the business or line of work?', 'என்ன தொழில் அல்லது பணித் துறை?'),
    placeholder: 'e.g. Textile shop, Chartered accountant',
    apply: (a, v) => ({ answers: { ...a, employer: text(v) || undefined } }),
  },
  {
    id: 'profession',
    input: 'text',
    when: isWorking,
    ask: (a, lang) => say(lang, `And what’s ${whose(a)} role?`, `${whoseTa(a)} பணி என்ன?`),
    placeholder: 'e.g. Software engineer, Doctor, Teacher',
    apply: (a, v) =>
      text(v).length < 2 || EMPTYISH.test(text(v)) || /^\d+$/.test(text(v))
        ? { error: 'Please type the role, like Accountant or Software engineer.' }
        : { answers: { ...a, profession: text(v) } },
  },
  {
    id: 'workCity',
    input: 'text',
    when: isWorking,
    ask: (_a, lang) => say(lang, 'Which city is the work in?', 'வேலை எந்த ஊரில்?'),
    placeholder: 'City',
    options: (a, lang) =>
      a.city
        ? [
            { label: say(lang, `Same — ${a.city}`, `அதே ஊர்: ${a.city}`), value: a.city },
            { label: 'Works remotely', value: 'Remote' },
          ]
        : [],
    apply: (a, v) =>
      looksLikePlace(text(v)) ? { answers: { ...a, workCity: text(v) } } : { error: 'Please type the name of a town or city.' },
  },
  {
    id: 'income',
    input: 'list',
    when: isWorking,
    ask: (a, lang) => say(lang, `${isSelf(a) ? 'Your' : capital(whose(a))} annual income`, `${whoseTa(a)} ஆண்டு வருமானம்`),
    hint: (_a, lang) =>
      say(
        lang,
        'Why we ask: families look for a similar lifestyle. This stays private: only a family whose invite is accepted sees it.',
        'ஏன் கேட்கிறோம்: குடும்பங்கள் ஒத்த வாழ்க்கை முறையை எதிர்பார்க்கின்றன. இது தனிப்பட்டது: விருப்பம் ஏற்கப்பட்ட குடும்பம் மட்டுமே பார்க்கும்.',
      ),
    options: () => opts(...ANNUAL_INCOME, INCOME_LATER),
    apply: (a, v) => {
      const range = text(v);
      if (range === INCOME_LATER) return { answers: { ...a, income: undefined } };
      return { answers: { ...a, income: { period: 'yearly', range } } };
    },
  },
  {
    id: 'height',
    input: 'list',
    ask: (a, lang) =>
      isSelf(a)
        ? say(lang, 'How tall are you?', 'உங்கள் உயரம் என்ன?')
        : say(lang, `How tall is ${who(a)}?`, `${whoTa(a)}-இன் உயரம் என்ன?`),
    options: () => HEIGHT_OPTIONS,
    apply: (a, v) => {
      const cm = Number(text(v));
      if (!cm || cm < 120 || cm > 230) return { error: 'Please pick a height from the list.' };
      return { answers: { ...a, heightCm: cm }, shown: formatHeight(cm) };
    },
  },
  {
    id: 'diet',
    input: 'single',
    ask: (_a, lang) => say(lang, 'Food preference?', 'உணவுப் பழக்கம்?'),
    options: () => fromRecord(DIET),
    apply: (a, v) => ({ answers: { ...a, diet: v as Diet }, shown: DIET[v as Diet] }),
  },
  {
    id: 'motherTongueLate',
    input: 'single',
    // Older profiles were made before mother tongue moved to sign-up.
    when: (a) => !a.motherTongue,
    ask: (_a, lang) => say(lang, 'Mother tongue?', 'தாய்மொழி?'),
    options: () => opts(...LANGUAGES.filter((l) => l !== 'English'), 'Other'),
    apply: (a, v) => ({ answers: { ...a, motherTongue: text(v) } }),
  },
  {
    id: 'about',
    input: 'text',
    multiline: true,
    maxLength: 1000,
    optional: true,
    ask: (a, lang) =>
      isSelf(a)
        ? say(lang, 'Tell families a little about yourself', 'உங்களைப் பற்றி குடும்பங்களுக்குச் சில வரிகள்')
        : say(lang, `Tell families a little about ${who(a)}`, `${whoTa(a)} பற்றி குடும்பங்களுக்குச் சில வரிகள்`),
    hint: (_a, lang) =>
      say(
        lang,
        'A short paragraph: studies, work, nature, family, what they hope for in a partner. You can change it later.',
        'ஒரு சிறிய பத்தி: படிப்பு, வேலை, குணம், குடும்பம், வாழ்க்கைத் துணையிடம் எதிர்பார்ப்பது. பிறகு மாற்றலாம்.',
      ),
    placeholder: 'Write a few lines…',
    apply: (a, v) => {
      const t = text(v);
      if (!t) return { answers: { ...a, about: undefined }, shown: '' };
      if (t.length < 20) return { error: 'Please write a little more (at least 20 characters), or tap Skip.' };
      return { answers: { ...a, about: t }, shown: t.length > 80 ? `${t.slice(0, 80)}…` : t };
    },
  },
  {
    id: 'verify',
    input: 'single',
    ask: (a, lang) =>
      isSelf(a) ? say(lang, 'Verify your profile', 'உங்கள் சுயவிவரத்தைச் சரிபார்க்கவும்') : say(lang, `Verify ${whose(a)} profile`, `${whoseTa(a)} சுயவிவரத்தைச் சரிபார்க்கவும்`),
    hint: (_a, lang) =>
      say(
        lang,
        'Verified profiles get more replies. The selfie is only for checking and is never shown to anyone. Verification is coming soon, so skip it for now.',
        'சரிபார்க்கப்பட்ட சுயவிவரங்களுக்கு அதிக பதில்கள் வரும். செல்ஃபி சரிபார்ப்புக்கு மட்டுமே, யாருக்கும் காட்டப்படாது. சரிபார்ப்பு விரைவில் வருகிறது; இப்போதைக்குத் தவிர்க்கவும்.',
      ),
    options: (a) => [
      {
        label: isSelf(a) ? 'Take a selfie now' : 'Send a link on WhatsApp, they take the selfie',
        value: 'link',
        description: 'Coming soon',
        disabled: true,
      },
      ...(isSelf(a) ? [] : [{ label: 'Take the selfie now, if they’re with you', value: 'selfie', description: 'Coming soon', disabled: true }]),
      { label: 'Skip for now', value: 'skip' },
    ],
    apply: (a) => ({ answers: a, shown: 'Skip for now' }),
  },
  {
    id: 'fatherOccupation',
    input: 'single',
    ask: (a, lang) => say(lang, `${isSelf(a) ? 'Your' : capital(whose(a))} father`, `${whoseTa(a)} தந்தை`),
    options: () => opts(...FATHER_OPTIONS),
    apply: (a, v) => ({ answers: { ...a, fatherOccupation: text(v) } }),
  },
  {
    id: 'motherOccupation',
    input: 'single',
    ask: (a, lang) => say(lang, `${isSelf(a) ? 'Your' : capital(whose(a))} mother`, `${whoseTa(a)} தாய்`),
    options: () => opts(...MOTHER_OPTIONS),
    apply: (a, v) => ({ answers: { ...a, motherOccupation: text(v) } }),
  },
  ...siblingSteps('brothers'),
  ...siblingSteps('sisters'),
  {
    id: 'livesWithFamily',
    input: 'single',
    ask: (a, lang) =>
      isSelf(a)
        ? say(lang, 'Do you live with your family?', 'நீங்கள் குடும்பத்துடன் வசிக்கிறீர்களா?')
        : say(lang, `${capital(doesWho(a))} live with the family?`, `${whoTa(a)} குடும்பத்துடன் வசிக்கிறாரா?`),
    options: () => [
      { label: 'Yes', value: 'yes' },
      { label: 'No', value: 'no' },
    ],
    apply: (a, v) => ({
      answers: { ...a, livesWithFamily: v === 'yes', familyCity: v === 'yes' ? (a.familyCity ?? a.city) : a.familyCity },
      shown: v === 'yes' ? 'Yes' : 'No',
    }),
  },
  {
    id: 'familyCity',
    input: 'text',
    // Living with the family means the family's town is the city already given.
    when: (a) => !a.livesWithFamily || !a.city,
    ask: (_a, lang) => say(lang, 'Where does the family live?', 'குடும்பம் எந்த ஊரில் வசிக்கிறது?'),
    placeholder: 'Town or city',
    options: (a, lang) =>
      a.city ? [{ label: say(lang, `Same — ${a.city}`, `அதே ஊர்: ${a.city}`), value: a.city }] : [],
    apply: (a, v) =>
      looksLikePlace(text(v)) ? { answers: { ...a, familyCity: text(v) } } : { error: 'Please type the name of a town or city.' },
  },
  {
    id: 'familyStatus',
    input: 'single',
    confirm: true,
    ask: (_a, lang) => say(lang, 'Family’s financial status', 'குடும்பத்தின் பொருளாதார நிலை'),
    hint: (_a, lang) =>
      say(lang, 'Pick the one that fits best. Tap an option to see what it means.', 'பொருத்தமானதைத் தேர்ந்தெடுக்கவும். ஒவ்வொன்றின் பொருளையும் பார்க்கத் தட்டவும்.'),
    options: (_a, lang) =>
      (Object.keys(FAMILY_STATUS) as FamilyStatus[]).map((k) => ({
        label: FAMILY_STATUS[k][lang],
        value: k,
        description: lang === 'ta' ? FAMILY_STATUS[k].descTa : FAMILY_STATUS[k].descEn,
      })),
    apply: (a, v, lang) => ({ answers: { ...a, familyStatus: v as FamilyStatus }, shown: FAMILY_STATUS[v as FamilyStatus][lang] }),
  },
];

/**
 * Sign-up asks only who the profile is for, the name, bride/groom and religion, then birth details, then shows
 * matches (founder, 2026-12-06; religion added 2026-12-10, see services/community.ts). The rest of the essentials are asked by "Finish the profile" the first time someone
 * sends an interest or scans a wedding invitation.
 */
export const BOT_STEPS: BotStep[] = ALL_STEPS.map((st) => ({ ...st, segment: SEGMENT_OF[st.id] }));
const segmentRank = (st: BotStep) => SEGMENT_ORDER.indexOf(st.segment ?? 'start');
export const START_STEPS = BOT_STEPS.filter((st) => st.segment === 'start');
/** Section by section (sort is stable, so questions keep their order inside a section). */
export const FINISH_STEPS = BOT_STEPS.filter((st) => st.segment !== 'start').sort((x, y) => segmentRank(x) - segmentRank(y));


// ───────────── Family details (optional section) ─────────────

export const FAMILY_TYPE: Record<FamilyType, string> = { nuclear: 'Nuclear family', joint: 'Joint family' };
export const FAMILY_VALUES: Record<FamilyValues, string> = {
  traditional: 'Traditional',
  moderate: 'Moderate',
  liberal: 'Liberal',
};

/** "Middle class · Joint family · Traditional values", or undefined when none is given. `t` translates each piece. */

/** "Chennai, Tamil Nadu" / "Dallas, USA": where the bride/groom lives. */
export function describePlace(p: { city?: string; state?: string; country?: string }): string | undefined {
  const parts = [p.city, p.country === 'India' || !p.country ? p.state : p.country].filter(Boolean);
  return parts.length ? parts.join(', ') : undefined;
}

/** "Lives with family" / "Family in Madurai". */
export function describeFamilyHome(f: FamilyDetails | undefined, t: (s: string) => string): string | undefined {
  if (!f) return undefined;
  if (f.livesWithFamily) return f.familyCity ? `${t('Lives with family')} · ${f.familyCity}` : t('Lives with family');
  return f.familyCity;
}
export function describeFamily(f: FamilyDetails | undefined, t: (s: string) => string): string | undefined {
  const parts = [
    f?.familyStatus && t(FAMILY_STATUS[f.familyStatus].en),
    f?.familyType && t(FAMILY_TYPE[f.familyType]),
    f?.familyValues && t(`${FAMILY_VALUES[f.familyValues]} values`),
  ].filter(Boolean);
  return parts.length ? parts.join(' · ') : undefined;
}


// ───────────── Add another son or daughter (Settings → Account) ─────────────

/**
 * A parent who already runs a profile adds another child: only son or daughter, the name, and (if we don't know
 * it yet) father or mother. Their own name comes from the account. Bride/groom follows from son/daughter.
 */
export const ADD_CHILD_STEPS: BotStep[] = [
  {
    id: 'profileFor',
    input: 'single',
    segment: 'start',
    ask: (_a, lang) => say(lang, 'Who are we adding?', 'யாரைச் சேர்க்கிறோம்?'),
    options: () => (['son', 'daughter'] as const).map((k) => ({ label: PROFILE_FOR[k].label, value: k })),
    apply: (a, v) => {
      const pf = v as ProfileFor;
      return { answers: { ...a, profileFor: pf, gender: PROFILE_FOR[pf].gender }, shown: PROFILE_FOR[pf].label };
    },
  },
  ...BOT_STEPS.filter((st) => st.id === 'relationship').map((st) => ({ ...st, when: (a: OnboardingAnswers) => !a.relationship })),
  ...BOT_STEPS.filter((st) => st.id === 'fullName'),
];
