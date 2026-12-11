import { z } from 'zod';

/** Indian mobile number, 10 digits, starting 6–9. */
export const phoneSchema = z.string().regex(/^[6-9]\d{9}$/, 'Enter a 10-digit mobile number');

export const emailSchema = z
  .string()
  .trim()
  .regex(/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, 'Enter a valid email address');

export const otpSchema = z.string().regex(/^\d{6}$/, 'Enter the 6-digit code');

export const employmentEnum = z.enum(['private', 'government', 'defence', 'business', 'self_employed', 'not_working', 'student']);

/** What the sign-up chat collects before the profile is created: who it's for, the name(s), bride or groom. */
export const onboardingStartSchema = z
  .object({
    profileFor: z.enum(['self', 'son', 'daughter', 'brother', 'sister', 'relative']),
    guardianName: z.string().trim().min(2).optional(),
    relationship: z.enum(['father', 'mother', 'sibling', 'relative', 'other']).optional(),
    fullName: z.string().trim().min(2),
    gender: z.enum(['female', 'male']),
    /** Asked at sign-up (services/community.ts); a new son or daughter takes the family's religion. */
    religion: z.string().trim().min(1).optional(),
    /** Asked right after religion (founder, 2026-12-11). Horoscope screens default to Tamil either way. */
    motherTongue: z.string().trim().min(1).optional(),
  })
  .refine((a) => a.profileFor === 'self' || (a.guardianName && a.relationship), {
    message: 'A guardian needs their own name and relationship',
  });

export type OnboardingStart = z.infer<typeof onboardingStartSchema>;

/**
 * The rest of the essentials (PLAN.md §1b), asked by "Finish the profile" before the first interest or wedding
 * scan. A profile without them can browse matches and shortlist, but can't send interests or join a wedding.
 */
const count = z.number().int().min(0).max(9);
export const siblingsSchema = z.object({
  elderBrothers: count,
  youngerBrothers: count,
  elderSisters: count,
  youngerSisters: count,
});

const familyStatusEnum = z.enum(['affluent', 'upper_middle', 'middle', 'modest']);

export const profileDetailsSchema = z.object({
  maritalStatus: z.enum(['never_married', 'divorced', 'widowed', 'awaiting_divorce']),
  religion: z.string().min(1),
  community: z.string().trim().optional(),
  subCaste: z.string().trim().optional(),
  partnerReligion: z.enum(['same', 'any']),
  partnerCaste: z.enum(['same', 'any', 'chosen']).optional(),
  partnerCastes: z.array(z.string().trim().min(1)).optional(),
  motherTongue: z.string().min(1),
  languagesKnown: z.array(z.string()).min(1),
  city: z.string().trim().min(2),
  educationLevel: z.string().min(1),
  education: z.string().trim().min(2),
  employmentType: employmentEnum,
  profession: z.string().trim().optional(),
  employer: z.string().trim().optional(),
  workCity: z.string().trim().optional(),
  heightCm: z.number().int().min(120).max(230),
  diet: z.enum(['vegetarian', 'eggetarian', 'non_vegetarian', 'vegan']),
  income: z.object({ period: z.enum(['monthly', 'yearly']), range: z.string().min(1) }).optional(),
  siblings: siblingsSchema.optional(),
  country: z.string().trim().min(2).optional(),
  state: z.string().trim().min(2).optional(),
  about: z.string().trim().max(1000).optional(),
  fatherOccupation: z.string().trim().max(60).optional(),
  motherOccupation: z.string().trim().max(60).optional(),
  livesWithFamily: z.boolean().optional(),
  familyCity: z.string().trim().max(60).optional(),
  familyStatus: familyStatusEnum.optional(),
});

export type ProfileDetails = z.infer<typeof profileDetailsSchema>;

export const birthDetailsSchema = z.object({
  birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Pick the date of birth'),
  birthTime: z.string().regex(/^\d{2}:\d{2}$/, 'Pick the time of birth'),
  birthPlace: z.string().trim().min(2, 'Search for the place of birth and pick it from the list'),
  birthLatitude: z.number().min(-90).max(90),
  birthLongitude: z.number().min(-180).max(180),
  birthTimezone: z.string().min(3, 'Search for the place of birth and pick it from the list'),
});

/** A caste preference of "a few castes" needs at least one caste named. */
export const partnerCastesMessage = 'Name at least one other caste you’re open to, or pick “Caste no bar”.';

/** What "Edit details" can change after onboarding. Gender and birth details stay as set at sign-up. */
export const profileEditSchema = z.object({
  fullName: z.string().trim().min(2, 'Enter the full name'),
  maritalStatus: z.enum(['never_married', 'divorced', 'widowed', 'awaiting_divorce']),
  heightCm: z.number().int().min(120, 'Enter a height like 5′6″ or 168 cm').max(230, 'Enter a height like 5′6″ or 168 cm'),
  city: z.string().trim().min(2, 'Enter the city'),
  religion: z.string().min(1, 'Pick a religion'),
  community: z.string().trim().optional(),
  subCaste: z.string().trim().optional(),
  partnerReligion: z.enum(['same', 'any']),
  partnerCaste: z.enum(['same', 'any', 'chosen']),
  partnerCastes: z.array(z.string().trim().min(1)),
  motherTongue: z.string().min(1, 'Pick the mother tongue'),
  languagesKnown: z.array(z.string()).min(1, 'Pick at least one language'),
  educationLevel: z.string().optional(),
  education: z.string().trim().min(2, 'Enter the highest education'),
  employmentType: employmentEnum,
  profession: z.string().trim().optional(),
  employer: z.string().trim().optional(),
  workCity: z.string().trim().optional(),
  diet: z.enum(['vegetarian', 'eggetarian', 'non_vegetarian', 'vegan']),
  income: z.object({ period: z.enum(['monthly', 'yearly']), range: z.string().min(1) }).optional(),
  siblings: siblingsSchema.optional(),
}).refine((v) => !v.community || v.partnerCaste !== 'chosen' || v.partnerCastes.length > 0, {
  message: partnerCastesMessage,
});

export type ProfileEdit = z.infer<typeof profileEditSchema>;


export const inviteRelationSchema = z.enum([
  'father', 'mother', 'brother', 'sister', 'grandparent', 'uncle_aunt', 'cousin', 'friend',
]);

/** The only things an invited family member or well-wisher is asked when they join. */
export const joinFamilySchema = z.object({
  fullName: z.string().trim().min(2, 'Enter your name'),
  relation: inviteRelationSchema,
  about: z
    .string()
    .trim()
    .min(30, 'Write a few lines (at least 30 characters)')
    .max(600, 'Keep it under 600 characters'),
});

export type JoinFamily = z.infer<typeof joinFamilySchema>;

// ───────────── Optional sections ("Complete your profile") ─────────────

/** A paragraph in their own words (founder, 2026-12-11; was 300). */
export const ABOUT_MAX = 1000;

export const aboutSchema = z
  .string()
  .trim()
  .min(20, 'Write a few lines (at least 20 characters)')
  .max(ABOUT_MAX, 'Keep it under 1000 characters');

const shortText = z.string().trim().max(60).optional();

export const familyDetailsSchema = z.object({
  fatherOccupation: shortText,
  motherOccupation: shortText,
  familyType: z.enum(['nuclear', 'joint']).optional(),
  familyValues: z.enum(['traditional', 'moderate', 'liberal']).optional(),
  nativePlace: shortText,
  livesWithFamily: z.boolean().optional(),
  familyCity: shortText,
  familyStatus: z.enum(['affluent', 'upper_middle', 'middle', 'modest']).optional(),
});

export const partnerPrefsSchema = z
  .object({
    ageMin: z.number().int().min(18).max(70).optional(),
    ageMax: z.number().int().min(18).max(70).optional(),
    heightMinCm: z.number().int().min(120).max(230).optional(),
    heightMaxCm: z.number().int().min(120).max(230).optional(),
    educationMin: z.string().optional(),
    maritalStatus: z.array(z.enum(['never_married', 'divorced', 'widowed', 'awaiting_divorce'])).optional(),
    locations: z.array(z.string().trim().min(2)).optional(),
    diet: z.array(z.enum(['vegetarian', 'eggetarian', 'non_vegetarian', 'vegan'])).optional(),
    mustHave: z.array(z.enum(['age', 'height', 'education', 'maritalStatus', 'location', 'diet'])),
  })
  .refine((v) => v.ageMin == null || v.ageMax == null || v.ageMin <= v.ageMax, {
    message: 'The youngest age should be below the oldest.',
  })
  .refine((v) => v.heightMinCm == null || v.heightMaxCm == null || v.heightMinCm <= v.heightMaxCm, {
    message: 'The shortest height should be below the tallest.',
  });

/** Contact details: who they are (father, mother, guardian) and their mobile; their name and work if they like. */
export const contactSchema = z.object({
  personName: z.string().trim().refine((v) => v === '' || v.length >= 2, { message: 'Please add the name to ask for' }),
  relation: z.enum(['father', 'mother', 'guardian']),
  phone: z
    .string()
    .trim()
    .refine((v) => phoneSchema.safeParse(v).success, { message: 'Enter a 10-digit mobile number' }),
  work: z.string().trim().max(60).optional(),
});
