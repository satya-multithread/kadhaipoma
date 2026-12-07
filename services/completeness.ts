import type { Profile } from '@/types/domain';
import { hasFullDetails } from './profiles';

/**
 * "Complete your profile" (Profile tab): how full the profile is, and what to add next.
 * The essentials asked at sign-up and in "Finish the profile" are the base; each optional part adds its share.
 * Pure function: the same in mock and Supabase mode.
 */

export type ProfilePart = 'essentials' | 'photos' | 'about' | 'family' | 'career' | 'partner' | 'contact';

/** Shares out of 100. Photos and "about" weigh most: they're what families look at first. */
const WEIGHT: Record<ProfilePart, number> = {
  essentials: 40,
  photos: 15,
  about: 15,
  family: 10,
  career: 5,
  partner: 10,
  contact: 5,
};

/** Where each part is filled in. Career extras (company, work city, education level) live in Edit details. */
export const PART_ROUTE: Record<ProfilePart, string> = {
  essentials: '/finish-profile',
  photos: '/photos',
  about: '/edit/about',
  family: '/edit/family',
  career: '/edit-profile',
  partner: '/edit/partner',
  contact: '/edit/contact',
};

/** Whether each part counts as done. */
export function partsDone(p: Profile): Record<ProfilePart, boolean> {
  const f = p.familyDetails ?? {};
  const familyFilled = [f.fatherOccupation, f.motherOccupation, f.familyType, f.familyValues, f.nativePlace].filter(
    Boolean,
  ).length;
  const prefs = p.partnerPrefs;
  const working = p.employmentType && p.employmentType !== 'not_working';
  return {
    essentials: hasFullDetails(p),
    photos: (p.photos?.length ?? 0) > 0,
    about: !!p.about?.trim(),
    // Three of the five is enough: not every family wants to fill in everything.
    family: familyFilled >= 3,
    career: !!p.educationLevel && (!working || (!!p.employer && !!p.workCity)),
    partner:
      !!prefs &&
      (prefs.ageMin != null ||
        prefs.heightMinCm != null ||
        !!prefs.educationMin ||
        (prefs.maritalStatus?.length ?? 0) > 0 ||
        (prefs.locations?.length ?? 0) > 0 ||
        (prefs.diet?.length ?? 0) > 0),
    contact: !!p.hasContact,
  };
}

export interface Completeness {
  /** 0–100. */
  percent: number;
  /** What's left, heaviest first. The essentials are left out: the Profile tab has its own "Finish the profile". */
  next: ProfilePart[];
}

/** How many of the essentials are filled in, 0–1, so a nearly finished profile doesn't read as 0%. */
function essentialsShare(p: Profile): number {
  const fields = [
    p.maritalStatus,
    p.religion,
    p.partnerReligion,
    p.motherTongue,
    p.languagesKnown.length > 0,
    p.city,
    p.education,
    p.employmentType,
    p.heightCm,
    p.diet,
  ];
  return fields.filter(Boolean).length / fields.length;
}

export function profileCompleteness(p: Profile): Completeness {
  const done = partsDone(p);
  const parts = Object.keys(WEIGHT) as ProfilePart[];
  const percent = Math.round(
    parts.reduce((sum, k) => sum + (k === 'essentials' ? WEIGHT[k] * essentialsShare(p) : done[k] ? WEIGHT[k] : 0), 0),
  );
  const order: ProfilePart[] = ['photos', 'about', 'family', 'partner', 'contact', 'career'];
  return { percent, next: order.filter((k) => !done[k]) };
}
