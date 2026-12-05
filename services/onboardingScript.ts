import type {
  Diet,
  EmploymentType,
  Gender,
  MaritalStatus,
  PartnerCaste,
  PartnerReligion,
  ProfileFor,
  Relationship,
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
  education?: string;
  employmentType?: EmploymentType;
  profession?: string;
  employer?: string;
  workCity?: string;
  heightCm?: number;
  diet?: Diet;
}

export interface BotOption {
  label: string;
  value: string;
}

type ApplyResult = { answers: OnboardingAnswers; shown?: string } | { error: string };

export interface BotStep {
  id: string;
  /** single = tap one chip; multi = tap several then "Done"; text = type (chips are quick-fill suggestions). */
  input: 'single' | 'multi' | 'text';
  ask: (a: OnboardingAnswers) => string;
  options?: (a: OnboardingAnswers) => BotOption[];
  /** For multi steps: chips selected when the step opens. */
  preselect?: (a: OnboardingAnswers) => string[];
  placeholder?: string;
  keyboard?: 'default' | 'number-pad';
  optional?: boolean;
  /** Skip the step when this returns false. */
  when?: (a: OnboardingAnswers) => boolean;
  apply: (a: OnboardingAnswers, value: string | string[]) => ApplyResult;
  ack?: (a: OnboardingAnswers) => string | undefined;
}

// ───────────── Wording helpers ─────────────

const isSelf = (a: OnboardingAnswers) => a.profileFor === 'self';
const first = (name?: string) => name?.trim().split(/\s+/)[0];
/** "you" / "Meena" / "your daughter" */
const who = (a: OnboardingAnswers) => (isSelf(a) ? 'you' : (first(a.fullName) ?? `your ${a.profileFor}`));
/** "do you" / "does Meena" */
const doesWho = (a: OnboardingAnswers) => (isSelf(a) ? 'do you' : `does ${who(a)}`);
/** "your" / "Meena's" */
const whose = (a: OnboardingAnswers) => (isSelf(a) ? 'your' : `${who(a)}’s`);

const opts = (...labels: string[]): BotOption[] => labels.map((l) => ({ label: l, value: l }));
const text = (v: string | string[]) => (Array.isArray(v) ? v.join(', ') : v).trim();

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

/** "Hindu only" / "Any religion", worded around their own religion. */
export function partnerReligionLabels(religion?: string): Record<PartnerReligion, string> {
  return { same: religion && religion !== 'Other' ? `${religion} only` : 'Same religion only', any: 'Any religion' };
}

/** "Mudaliar only" / "Caste no bar" / "A few castes". */
export function partnerCasteLabels(community?: string): Record<PartnerCaste, string> {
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
export function describePartnerPreference(p: {
  religion?: string;
  community?: string;
  partnerReligion?: PartnerReligion;
  partnerCaste?: PartnerCaste;
  partnerCastes?: string[];
}): string {
  const religion = partnerReligionLabels(p.religion)[p.partnerReligion ?? 'any'];
  if (!p.community) return religion;
  const caste =
    p.partnerCaste === 'chosen'
      ? [p.community, ...(p.partnerCastes ?? [])].join(', ')
      : partnerCasteLabels(p.community)[p.partnerCaste ?? 'any'];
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

export const BOT_INTRO = [
  'Vanakkam! 🙏 I’ll help set up the profile.',
  'No long forms — just a few quick questions about what matters for a good match. You can add more later.',
];

export const BOT_OUTRO = [
  'Thank you! That’s the basics done. 🎉',
  'Next come the exact birth details for the horoscope. That part uses date and time pickers, so it’s accurate.',
];

export const BOT_STEPS: BotStep[] = [
  {
    id: 'profileFor',
    input: 'single',
    ask: () => 'First, who is this profile for?',
    options: () => (Object.keys(PROFILE_FOR) as ProfileFor[]).map((k) => ({ label: PROFILE_FOR[k].label, value: k })),
    apply: (a, v) => {
      const pf = v as ProfileFor;
      const meta = PROFILE_FOR[pf];
      return { answers: { ...a, profileFor: pf, gender: meta.gender, relationship: meta.relationship }, shown: meta.label };
    },
    ack: (a) =>
      isSelf(a) ? 'Lovely — let’s set up your profile.' : 'Wonderful — families finding families is what we’re here for.',
  },
  {
    id: 'guardianName',
    input: 'text',
    when: (a) => !isSelf(a),
    ask: () => 'And what’s your name?',
    placeholder: 'Your name',
    apply: (a, v) => (text(v).length < 2 ? { error: 'Please enter your name.' } : { answers: { ...a, guardianName: text(v) } }),
    ack: (a) => `Nice to meet you, ${first(a.guardianName)}!`,
  },
  {
    id: 'relationship',
    input: 'single',
    when: (a) => a.profileFor === 'son' || a.profileFor === 'daughter',
    ask: () => 'Are you the father or the mother?',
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
    ask: (a) => (isSelf(a) ? 'What’s your full name?' : `What’s your ${a.profileFor}’s full name?`),
    placeholder: 'Full name',
    apply: (a, v) => (text(v).length < 2 ? { error: 'Please enter the full name.' } : { answers: { ...a, fullName: text(v) } }),
    ack: (a) => (isSelf(a) ? `Nice to meet you, ${first(a.fullName)}!` : undefined),
  },
  {
    id: 'gender',
    input: 'single',
    when: (a) => !a.gender,
    ask: (a) => (isSelf(a) ? 'Are you looking as a bride or a groom?' : `Is ${who(a)} looking as a bride or a groom?`),
    options: () => [
      { label: 'Bride', value: 'female' },
      { label: 'Groom', value: 'male' },
    ],
    apply: (a, v) => ({ answers: { ...a, gender: v as Gender } }),
  },
  {
    id: 'maritalStatus',
    input: 'single',
    ask: (a) => `What’s ${whose(a)} marital status?`,
    options: () => fromRecord(MARITAL),
    apply: (a, v) => ({ answers: { ...a, maritalStatus: v as MaritalStatus }, shown: MARITAL[v as MaritalStatus] }),
  },
  {
    id: 'religion',
    input: 'single',
    ask: () => 'Which religion does the family follow?',
    options: () => opts(...RELIGIONS),
    apply: (a, v) => ({ answers: { ...a, religion: text(v) } }),
  },
  {
    id: 'community',
    input: 'text',
    optional: true,
    ask: () => 'Community or caste? You can skip this if it doesn’t matter to your family.',
    placeholder: 'e.g. Mudaliar, Iyer, Nadar, Reddy…',
    apply: (a, v) => ({ answers: { ...a, community: text(v) || undefined } }),
  },
  {
    id: 'subCaste',
    input: 'text',
    optional: true,
    when: (a) => !!a.community,
    ask: () => 'Sub-caste, if your family goes by one? This is optional.',
    placeholder: 'e.g. Thondaimandala, Vadama…',
    apply: (a, v) => ({ answers: { ...a, subCaste: text(v) || undefined } }),
  },
  {
    id: 'partnerReligion',
    input: 'single',
    ask: (a) => `Should ${whose(a)} matches be from the same religion only, or is any religion fine?`,
    options: (a) => fromRecord(partnerReligionLabels(a.religion)),
    apply: (a, v) => ({
      answers: { ...a, partnerReligion: v as PartnerReligion },
      shown: partnerReligionLabels(a.religion)[v as PartnerReligion],
    }),
  },
  {
    id: 'partnerCaste',
    input: 'single',
    when: (a) => !!a.community,
    ask: (a) => `And caste? Only ${a.community}, caste no bar, or a few castes you’re open to?`,
    options: (a) => fromRecord(partnerCasteLabels(a.community)),
    apply: (a, v) => ({
      answers: { ...a, partnerCaste: v as PartnerCaste, partnerCastes: v === 'chosen' ? a.partnerCastes : undefined },
      shown: partnerCasteLabels(a.community)[v as PartnerCaste],
    }),
  },
  {
    id: 'partnerCastes',
    input: 'text',
    when: (a) => a.partnerCaste === 'chosen',
    ask: (a) => `Which castes besides ${a.community}? Separate them with commas.`,
    placeholder: 'e.g. Pillai, Chettiar',
    apply: (a, v) => {
      const list = splitCastes(text(v)).filter((c) => c.toLowerCase() !== a.community?.toLowerCase());
      return list.length === 0
        ? { error: 'Name at least one other caste, separated by commas.' }
        : { answers: { ...a, partnerCastes: list }, shown: list.join(', ') };
    },
  },
  {
    id: 'motherTongue',
    input: 'single',
    ask: () => 'Mother tongue?',
    options: () => opts(...LANGUAGES.filter((l) => l !== 'English'), 'Other'),
    apply: (a, v) => ({ answers: { ...a, motherTongue: text(v) } }),
  },
  {
    id: 'languagesKnown',
    input: 'multi',
    ask: (a) => `Which languages ${doesWho(a)} speak? Tap all that apply.`,
    options: () => opts(...LANGUAGES),
    preselect: (a) => (a.motherTongue && LANGUAGES.includes(a.motherTongue) ? [a.motherTongue] : []),
    apply: (a, v) => {
      const list = Array.isArray(v) ? v : [v];
      return list.length === 0 ? { error: 'Pick at least one language.' } : { answers: { ...a, languagesKnown: list } };
    },
  },
  {
    id: 'city',
    input: 'text',
    ask: (a) => `Which city ${doesWho(a)} live in?`,
    placeholder: 'City',
    options: () => opts('Chennai', 'Bengaluru', 'Hyderabad', 'Coimbatore', 'Madurai'),
    apply: (a, v) => (text(v).length < 2 ? { error: 'Please enter a city.' } : { answers: { ...a, city: text(v) } }),
  },
  {
    id: 'education',
    input: 'text',
    ask: (a) => `What’s ${whose(a)} highest education?`,
    placeholder: 'e.g. B.E. Computer Science, MBBS, MBA',
    apply: (a, v) => (text(v).length < 2 ? { error: 'Please enter the education.' } : { answers: { ...a, education: text(v) } }),
  },
  {
    id: 'employmentType',
    input: 'single',
    ask: (a) => `Where ${doesWho(a)} work?`,
    options: () => fromRecord(EMPLOYMENT),
    apply: (a, v) => ({ answers: { ...a, employmentType: v as EmploymentType }, shown: EMPLOYMENT[v as EmploymentType] }),
  },
  {
    id: 'employer',
    input: 'text',
    when: (a) => a.employmentType === 'private' || a.employmentType === 'government',
    ask: (a) => (a.employmentType === 'government' ? 'Which department or organisation?' : 'Which company?'),
    placeholder: 'Company / organisation name',
    apply: (a, v) => (text(v).length < 2 ? { error: 'Please enter the name.' } : { answers: { ...a, employer: text(v) } }),
  },
  {
    id: 'business',
    input: 'text',
    optional: true,
    when: (a) => a.employmentType === 'business' || a.employmentType === 'self_employed',
    ask: () => 'What’s the business or line of work?',
    placeholder: 'e.g. Textile shop, Chartered accountant',
    apply: (a, v) => ({ answers: { ...a, employer: text(v) || undefined } }),
  },
  {
    id: 'profession',
    input: 'text',
    when: (a) => a.employmentType !== 'not_working',
    ask: (a) => `And what’s ${whose(a)} role?`,
    placeholder: 'e.g. Software engineer, Doctor, Teacher',
    apply: (a, v) => (text(v).length < 2 ? { error: 'Please enter the role.' } : { answers: { ...a, profession: text(v) } }),
  },
  {
    id: 'workCity',
    input: 'text',
    when: (a) => a.employmentType !== 'not_working',
    ask: () => 'Which city is the work in?',
    placeholder: 'City',
    options: (a) => (a.city ? [{ label: `Same — ${a.city}`, value: a.city }, { label: 'Works remotely', value: 'Remote' }] : []),
    apply: (a, v) => (text(v).length < 2 ? { error: 'Please enter a city.' } : { answers: { ...a, workCity: text(v) } }),
  },
  {
    id: 'height',
    input: 'text',
    ask: (a) => (isSelf(a) ? 'How tall are you?' : `How tall is ${who(a)}?`),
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
    ask: () => 'Food preference?',
    options: () => fromRecord(DIET),
    apply: (a, v) => ({ answers: { ...a, diet: v as Diet }, shown: DIET[v as Diet] }),
  },
];

/** Index of the next step that applies, starting at `from`; BOT_STEPS.length when finished. */
export function nextStepIndex(from: number, a: OnboardingAnswers) {
  let i = from;
  while (i < BOT_STEPS.length && BOT_STEPS[i].when && !BOT_STEPS[i].when!(a)) i++;
  return i;
}
