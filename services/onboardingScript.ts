import { isServedReligion } from '@/services/community';
import type { Lang } from '@/state/language';
import type {
  FamilyDetails,
  FamilyType,
  FamilyValues,
  Diet,
  EmploymentType,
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
}

export interface BotOption {
  label: string;
  value: string;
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
  /** single = tap one chip; multi = tap several then "Done"; text = type (chips are quick-fill suggestions). */
  input: 'single' | 'multi' | 'text';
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
export type SegmentId = 'start' | 'about' | 'roots' | 'work' | 'looking';

export const SEGMENTS: Record<SegmentId, { en: string; ta: string }> = {
  start: { en: 'Getting started', ta: 'தொடக்கம்' },
  about: { en: 'Personal details', ta: 'தனிப்பட்ட விவரங்கள்' },
  roots: { en: 'Family roots', ta: 'குடும்ப வேர்கள்' },
  work: { en: 'Studies and work', ta: 'படிப்பும் பணியும்' },
  looking: { en: 'Looking for', ta: 'எதிர்பார்ப்பு' },
};

/** Which section each question sits in. "Finish the profile" asks them section by section, in this order. */
const SEGMENT_ORDER: SegmentId[] = ['start', 'about', 'roots', 'work', 'looking'];
const SEGMENT_OF: Record<string, SegmentId> = {
  profileFor: 'start',
  guardianName: 'start',
  relationship: 'start',
  fullName: 'start',
  gender: 'start',
  maritalStatus: 'about',
  height: 'about',
  diet: 'about',
  // Asked at sign-up, before any profile exists: we serve Hindu, Jain, Sikh and Buddhist families for now
  // (services/community.ts), so a family of another religion is told kindly before they fill anything else in.
  religion: 'start',
  community: 'roots',
  subCaste: 'roots',
  brothers: 'roots',
  brothersElder: 'roots',
  sisters: 'roots',
  sistersElder: 'roots',
  motherTongue: 'roots',
  languagesKnown: 'roots',
  city: 'roots',
  educationLevel: 'work',
  education: 'work',
  employmentType: 'work',
  employer: 'work',
  business: 'work',
  profession: 'work',
  workCity: 'work',
  income: 'work',
  partnerReligion: 'looking',
  partnerCaste: 'looking',
  partnerCastes: 'looking',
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

export const MARITAL: Record<MaritalStatus, string> = {
  never_married: 'Never married',
  divorced: 'Divorced',
  widowed: 'Widowed',
  awaiting_divorce: 'Awaiting divorce',
};

export const EMPLOYMENT: Record<EmploymentType, string> = {
  private: 'Private company',
  government: 'Government',
  business: 'Own business',
  self_employed: 'Self-employed',
  not_working: 'Not working at the moment',
};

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
        'கதைபோமா தற்போது எல்லா சாதிகளையும் சேர்ந்த இந்து, ஜைன, சீக்கிய, பௌத்தக் குடும்பங்களுக்குச் சேவை செய்கிறது. எல்லா மதங்களையும் மதிக்கிறோம்; வரும் ஆண்டுகளில் மற்ற சமூகங்களையும் வரவேற்க நம்புகிறோம்.',
      ]
    : [
        'Vanakkam! 🙏 I’ll help set up the profile.',
        'Just a few quick questions to start. You’ll see matches in about two minutes, and the rest can wait.',
        'Kadhaipoma currently serves Hindu, Jain, Sikh and Buddhist families of every caste. We respect every faith, and we hope to welcome other communities in the coming years.',
      ];

export const BOT_OUTRO = (lang: Lang) =>
  lang === 'ta'
    ? ['நன்றி! 🎉', 'அடுத்து, ஜாதகத்துக்கான துல்லியமான பிறப்பு விவரங்கள். அதன் பிறகு உடனே வரன்களைப் பார்க்கலாம்.']
    : [
        'Thank you! 🎉',
        'Next come the exact birth details for the horoscope. Then you can look at matches straight away.',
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
      return { answers: { ...a, profileFor: pf, gender: meta.gender, relationship: meta.relationship }, shown: meta.label };
    },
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
    ask: (_a, lang) => say(lang, 'Which religion does the family follow?', 'குடும்பம் எந்த மதத்தைப் பின்பற்றுகிறது?'),
    options: () => opts(...RELIGIONS),
    apply: (a, v) => ({ answers: { ...a, religion: text(v) } }),
    stop: (a) => !isServedReligion(a.religion),
  },
  {
    id: 'community',
    input: 'text',
    optional: true,
    ask: (_a, lang) =>
      say(
        lang,
        'Community or caste? You can skip this if it doesn’t matter to your family.',
        'சமூகம் அல்லது சாதி? உங்கள் குடும்பத்துக்கு இது முக்கியமில்லை என்றால் தவிர்க்கலாம்.',
      ),
    placeholder: 'e.g. Mudaliar, Iyer, Nadar, Reddy…',
    apply: (a, v) => ({ answers: { ...a, community: text(v) || undefined } }),
  },
  {
    id: 'subCaste',
    input: 'text',
    optional: true,
    when: (a) => !!a.community,
    ask: (_a, lang) =>
      say(lang, 'Sub-caste, if your family goes by one? This is optional.', 'உட்பிரிவு ஏதேனும் உண்டா? இது விருப்பத்துக்குரியது.'),
    placeholder: 'e.g. Thondaimandala, Vadama…',
    apply: (a, v) => ({ answers: { ...a, subCaste: text(v) || undefined } }),
  },
  {
    id: 'partnerReligion',
    input: 'single',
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
    when: (a) => !!a.community,
    ask: (a, lang) =>
      say(
        lang,
        `And caste? Only ${a.community}, caste no bar, or a few castes you’re open to?`,
        `சாதி? ${a.community} மட்டுமா, சாதி தடையில்லையா, அல்லது சில சாதிகளா?`,
      ),
    options: (a, lang) => fromRecord(partnerCasteLabels(a.community, lang)),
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
  ...siblingSteps('brothers'),
  ...siblingSteps('sisters'),
  {
    id: 'motherTongue',
    input: 'single',
    ask: (_a, lang) => say(lang, 'Mother tongue?', 'தாய்மொழி?'),
    options: () => opts(...LANGUAGES.filter((l) => l !== 'English'), 'Other'),
    apply: (a, v) => ({ answers: { ...a, motherTongue: text(v) } }),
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
    id: 'city',
    input: 'text',
    ask: (a, lang) =>
      isSelf(a)
        ? say(lang, 'Which city do you live in?', 'நீங்கள் எந்த ஊரில் வசிக்கிறீர்கள்?')
        : say(lang, `Which city ${doesWho(a)} live in?`, `${whoTa(a)} எந்த ஊரில் வசிக்கிறார்?`),
    placeholder: 'City',
    options: () => opts('Chennai', 'Bengaluru', 'Hyderabad', 'Coimbatore', 'Madurai'),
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
    id: 'educationLevel',
    input: 'single',
    ask: (a, lang) => say(lang, `What’s ${whose(a)} highest education?`, `${whoseTa(a)} உயர் கல்வித் தகுதி என்ன?`),
    options: () => opts(...EDUCATION_LEVELS),
    apply: (a, v) => {
      const level = text(v);
      const noDegree = level === '10th or below' || level === '12th';
      // Keep a degree they already typed, unless the new level has none.
      return { answers: { ...a, educationLevel: level, education: noDegree || !a.education ? level : a.education } };
    },
    ack: (_a, lang) =>
      say(
        lang,
        'Education is one of the first things families look at, so it’s good to have it on the profile.',
        'பெரும்பாலான குடும்பங்கள் முதலில் பார்ப்பது கல்வியைத்தான். இது சுயவிவரத்தில் இருப்பது நல்லது.',
      ),
  },
  {
    id: 'education',
    input: 'text',
    optional: true,
    when: (a) => a.educationLevel !== '10th or below' && a.educationLevel !== '12th',
    ask: (_a, lang) =>
      say(
        lang,
        'Which degree or course, and the subject? You can skip this.',
        'எந்தப் பட்டம் அல்லது படிப்பு, எந்தப் பாடம்? தவிர்க்கலாம்.',
      ),
    placeholder: 'e.g. B.E. Computer Science, MBBS, MBA',
    apply: (a, v) => {
      const typed = text(v);
      if (!typed) return { answers: { ...a, education: a.educationLevel }, shown: '' };
      if (EMPTYISH.test(typed) || /^\d+$/.test(typed)) {
        return { error: 'Please type the degree or course, like B.Com or B.E. Civil, or tap Skip.' };
      }
      const doubt = softCheck(
        a,
        typed,
        WORK_WORDS.test(typed),
        'That sounds like work rather than a degree. We ask about work next. Which course did they study? If this really is the course, send it again.',
      );
      return doubt ?? { answers: { ...a, education: typed, doubted: undefined } };
    },
  },
  {
    id: 'employmentType',
    input: 'single',
    ask: (a, lang) =>
      isSelf(a)
        ? say(lang, 'Where do you work?', 'நீங்கள் எங்கே வேலை செய்கிறீர்கள்?')
        : say(lang, `Where ${doesWho(a)} work?`, `${whoTa(a)} எங்கே வேலை செய்கிறார்?`),
    options: () => fromRecord(EMPLOYMENT),
    apply: (a, v) => ({ answers: { ...a, employmentType: v as EmploymentType }, shown: EMPLOYMENT[v as EmploymentType] }),
  },
  {
    id: 'employer',
    input: 'text',
    when: (a) => a.employmentType === 'private' || a.employmentType === 'government',
    ask: (a, lang) =>
      a.employmentType === 'government'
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
    when: (a) => a.employmentType !== 'not_working',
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
    when: (a) => a.employmentType !== 'not_working',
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
    input: 'single',
    when: (a) => !!a.employmentType && a.employmentType !== 'not_working',
    ask: (a, lang) => {
      const yearly = a.employmentType === 'business' || a.employmentType === 'self_employed';
      return yearly
        ? say(
            lang,
            `Roughly what is ${whose(a)} yearly income? This stays private: only a family whose invite is accepted sees it.`,
            `${whoseTa(a)} ஆண்டு வருமானம் தோராயமாக எவ்வளவு? இது தனிப்பட்டது: விருப்பம் ஏற்கப்பட்ட குடும்பம் மட்டுமே பார்க்கும்.`,
          )
        : say(
            lang,
            `Roughly what is ${whose(a)} monthly salary? This stays private: only a family whose invite is accepted sees it.`,
            `${whoseTa(a)} மாதச் சம்பளம் தோராயமாக எவ்வளவு? இது தனிப்பட்டது: விருப்பம் ஏற்கப்பட்ட குடும்பம் மட்டுமே பார்க்கும்.`,
          );
    },
    options: (a) =>
      opts(...(a.employmentType === 'business' || a.employmentType === 'self_employed' ? YEARLY_INCOME : MONTHLY_INCOME), INCOME_LATER),
    apply: (a, v) => {
      const range = text(v);
      if (range === INCOME_LATER) return { answers: { ...a, income: undefined } };
      const period = YEARLY_INCOME.includes(range) ? 'yearly' : 'monthly';
      return { answers: { ...a, income: { period, range } } };
    },
    ack: (a, lang) =>
      a.income
        ? say(
            lang,
            'Thank you. This stays private until you accept a family’s invite.',
            'நன்றி. நீங்கள் ஒரு குடும்பத்தின் அழைப்பை ஏற்கும் வரை இது தனிப்பட்டதாகவே இருக்கும்.',
          )
        : undefined,
  },
  {
    id: 'height',
    input: 'text',
    ask: (a, lang) =>
      isSelf(a)
        ? say(lang, 'How tall are you?', 'உங்கள் உயரம் என்ன?')
        : say(lang, `How tall is ${who(a)}?`, `${whoTa(a)}-இன் உயரம் என்ன?`),
    placeholder: 'e.g. 5\'6" or 168 cm',
    apply: (a, v) => {
      const cm = parseHeight(text(v));
      if (cm == null || cm < 120 || cm > 230) return { error: 'Sorry, I didn’t get that. Try something like 5\'6" or 168 cm.' };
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

/** "Joint family · Traditional values", or undefined when neither is given. `t` translates each piece. */
export function describeFamily(f: FamilyDetails | undefined, t: (s: string) => string): string | undefined {
  const parts = [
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
