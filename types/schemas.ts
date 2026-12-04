import { z } from 'zod';

/** Indian mobile number, 10 digits, starting 6–9. */
export const phoneSchema = z.string().regex(/^[6-9]\d{9}$/, 'Enter a 10-digit mobile number');

export const emailSchema = z
  .string()
  .trim()
  .regex(/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, 'Enter a valid email address');

export const otpSchema = z.string().regex(/^\d{6}$/, 'Enter the 6-digit code');

/** Everything the onboarding bot must have collected before the profile is created. */
export const onboardingBasicsSchema = z
  .object({
    profileFor: z.enum(['self', 'son', 'daughter', 'brother', 'sister', 'relative']),
    guardianName: z.string().trim().min(2).optional(),
    relationship: z.enum(['father', 'mother', 'sibling', 'relative', 'other']).optional(),
    fullName: z.string().trim().min(2),
    gender: z.enum(['female', 'male']),
    maritalStatus: z.enum(['never_married', 'divorced', 'widowed', 'awaiting_divorce']),
    religion: z.string().min(1),
    community: z.string().trim().optional(),
    motherTongue: z.string().min(1),
    languagesKnown: z.array(z.string()).min(1),
    city: z.string().trim().min(2),
    education: z.string().trim().min(2),
    employmentType: z.enum(['private', 'government', 'business', 'self_employed', 'not_working']),
    profession: z.string().trim().optional(),
    employer: z.string().trim().optional(),
    workCity: z.string().trim().optional(),
    heightCm: z.number().int().min(120).max(230),
    diet: z.enum(['vegetarian', 'eggetarian', 'non_vegetarian', 'vegan']),
  })
  .refine((a) => a.profileFor === 'self' || (a.guardianName && a.relationship), {
    message: 'A guardian needs their own name and relationship',
  });

export type OnboardingBasics = z.infer<typeof onboardingBasicsSchema>;

export const birthDetailsSchema = z.object({
  birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Pick the date of birth'),
  birthTime: z.string().regex(/^\d{2}:\d{2}$/, 'Pick the time of birth'),
  birthPlace: z.string().trim().min(2, 'Enter the place of birth'),
});
