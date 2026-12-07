import type { Siblings, BirthDetails, Diet, FamilyDetails, Gender, MaritalStatus, PartnerCaste, PartnerPrefs, PartnerReligion, WeddingEvent, PhotoVisibility, ProfilePhoto } from '@/types/domain';

/**
 * Other families' brides and grooms for the matches feed (mock mode only).
 * The seed personas in `db.ts` (Meena, Karthik, Divya) are added to this pool by `services/discovery.ts`.
 */
export interface PoolProfile {
  id: string;
  name: string;
  age: number;
  gender: Gender;
  heightCm: number;
  city: string;
  religion: string;
  community?: string;
  /** Their family's preference; missing = any. */
  partnerReligion?: PartnerReligion;
  partnerCaste?: PartnerCaste;
  partnerCastes?: string[];
  motherTongue: string;
  languagesKnown: string[];
  maritalStatus: MaritalStatus;
  diet: Diet;
  education: string;
  /** From EDUCATION_LEVELS, when known (seed personas). Must-haves on education skip profiles without it. */
  educationLevel?: string;
  profession: string;
  rasi: string;
  nakshatra: string;
  hasPhoto: boolean;
  managedBy: 'self' | 'family';
  about?: string;
  siblings?: Siblings;
  /** False = horoscope matching off for this family. Missing = on. */
  usesAstrology?: boolean;
  /** When the bride/groom's identity was verified (demo: a few profiles). */
  verifiedAt?: string;
  /** Real photos (seed personas only; the demo pool has `hasPhoto` without images). */
  photos?: ProfilePhoto[];
  photoVisibility?: PhotoVisibility;
  /** When the profile joined (people who signed up in the demo). Seed personas get a date from their place in the pool. */
  joinedAt?: string;
  familyDetails?: FamilyDetails;
  /** Their partner preferences; must-haves apply both ways. */
  partnerPrefs?: PartnerPrefs;
}

const groom = (p: Omit<PoolProfile, 'gender' | 'religion' | 'motherTongue'> & Partial<PoolProfile>): PoolProfile => ({
  gender: 'male',
  religion: 'Hindu',
  motherTongue: 'Tamil',
  ...p,
});
const bride = (p: Omit<PoolProfile, 'gender' | 'religion' | 'motherTongue'> & Partial<PoolProfile>): PoolProfile => ({
  gender: 'female',
  religion: 'Hindu',
  motherTongue: 'Tamil',
  ...p,
});

export const MATCH_POOL: PoolProfile[] = [
  groom({
    id: 'm-vignesh', siblings: { elderBrothers: 0, youngerBrothers: 1, elderSisters: 1, youngerSisters: 0 }, verifiedAt: '2026-11-15T08:00:00Z',
    name: 'Vignesh Raman', age: 31, heightCm: 178, city: 'Bengaluru', community: 'Iyer',
    languagesKnown: ['Tamil', 'English', 'Kannada'], maritalStatus: 'never_married', diet: 'vegetarian',
    education: 'MD (Cardiology)', profession: 'Cardiologist', rasi: 'Simmam', nakshatra: 'Magha', hasPhoto: true,
    partnerReligion: 'same', partnerCaste: 'same',
    managedBy: 'family', about: 'Posted by his father. Vignesh is calm, loves Carnatic music and long drives.',
  }),
  groom({
    id: 'm-arun', siblings: { elderBrothers: 1, youngerBrothers: 0, elderSisters: 0, youngerSisters: 0 },
    name: 'Arun Prakash', age: 29, heightCm: 172, city: 'Chennai', community: 'Mudaliar',
    languagesKnown: ['Tamil', 'English'], maritalStatus: 'never_married', diet: 'non_vegetarian',
    education: 'B.Tech (IT)', profession: 'Software engineer', rasi: 'Mesham', nakshatra: 'Ashwini', hasPhoto: true,
    managedBy: 'self', about: 'Weekend cricketer, weekday coder. Close to my family in Mylapore.',
    usesAstrology: false, // demo: a family that doesn't match horoscopes
  }),
  groom({
    id: 'm-rahul', name: 'Rahul Mani', age: 28, heightCm: 170, city: 'Coimbatore', community: 'Gounder',
    languagesKnown: ['Tamil', 'English'], maritalStatus: 'never_married', diet: 'non_vegetarian',
    education: 'B.Com, CA', profession: 'Chartered accountant', rasi: 'Thulam', nakshatra: 'Swati', hasPhoto: false,
    managedBy: 'family',
    familyDetails: { fatherOccupation: 'Retired teacher', motherOccupation: 'Homemaker', nativePlace: 'Pollachi' },
  }),
  groom({
    id: 'm-sathish', name: 'Sathish Kumar', age: 34, heightCm: 175, city: 'Madurai', community: 'Pillai',
    languagesKnown: ['Tamil', 'English'], maritalStatus: 'divorced', diet: 'vegetarian',
    education: 'M.Sc (Physics)', profession: 'College lecturer', rasi: 'Dhanusu', nakshatra: 'Mula', hasPhoto: true,
    managedBy: 'self',
  }),
  groom({
    id: 'm-harish', name: 'Harish Venkat', age: 30, heightCm: 180, city: 'Chennai', community: 'Iyengar',
    languagesKnown: ['Tamil', 'English', 'Hindi'], maritalStatus: 'never_married', diet: 'vegetarian',
    education: 'MBA (Finance)', profession: 'Bank manager', rasi: 'Kanni', nakshatra: 'Hasta', hasPhoto: true,
    managedBy: 'family', about: 'Posted by his mother. Harish enjoys cooking and temple visits with the family.',
  }),
  groom({
    id: 'm-prakash', name: 'Prakash Iyer', age: 27, heightCm: 168, city: 'Hyderabad', community: 'Iyer',
    languagesKnown: ['Tamil', 'Telugu', 'English'], maritalStatus: 'never_married', diet: 'vegetarian',
    education: 'B.E. (CSE)', profession: 'Data engineer', rasi: 'Kumbam', nakshatra: 'Shatabhisha', hasPhoto: false,
    managedBy: 'self',
  }),
  groom({
    id: 'm-dinesh', name: 'Dinesh Babu', age: 32, heightCm: 173, city: 'Tiruchirappalli', community: 'Chettiar',
    languagesKnown: ['Tamil', 'English'], maritalStatus: 'never_married', diet: 'non_vegetarian',
    education: 'B.Sc', profession: 'Runs the family textile business', rasi: 'Viruchigam', nakshatra: 'Anuradha',
    hasPhoto: true, managedBy: 'family',
  }),

  bride({
    id: 'f-priyanka', siblings: { elderBrothers: 1, youngerBrothers: 0, elderSisters: 0, youngerSisters: 2 },
    name: 'Priyanka Natarajan', age: 27, heightCm: 162, city: 'Madurai', community: 'Pillai',
    languagesKnown: ['Tamil', 'English'], maritalStatus: 'never_married', diet: 'vegetarian',
    education: 'M.Sc (Statistics)', profession: 'Data scientist', rasi: 'Kadagam', nakshatra: 'Pushya', hasPhoto: true,
    managedBy: 'self', about: 'Bharatanatyam since I was six. Looking for someone who loves family get-togethers.',
    usesAstrology: false, // demo: a family that doesn't match horoscopes
    verifiedAt: '2026-11-20T10:00:00Z',
  }),
  bride({
    id: 'f-sneha', name: 'Sneha Prabhu', age: 25, heightCm: 158, city: 'Hyderabad', community: 'Iyer',
    languagesKnown: ['Tamil', 'Telugu', 'English'], maritalStatus: 'never_married', diet: 'vegetarian',
    education: 'MBBS', profession: 'Doctor', rasi: 'Meenam', nakshatra: 'Revati', hasPhoto: false, managedBy: 'family',
  }),
  bride({
    id: 'f-kavya', siblings: { elderBrothers: 0, youngerBrothers: 0, elderSisters: 0, youngerSisters: 0 },
    name: 'Kavya Shankar', age: 28, heightCm: 165, city: 'Bengaluru', community: 'Mudaliar',
    languagesKnown: ['Tamil', 'English', 'Kannada'], maritalStatus: 'never_married', diet: 'vegetarian',
    education: 'B.E. (ECE)', profession: 'Software engineer', rasi: 'Rishabam', nakshatra: 'Rohini', hasPhoto: true,
    managedBy: 'self', verifiedAt: '2026-11-28T09:30:00Z',
  }),
  bride({
    id: 'f-anitha', name: 'Anitha Ravi', age: 26, heightCm: 160, city: 'Chennai', community: 'Gounder',
    languagesKnown: ['Tamil', 'English'], maritalStatus: 'never_married', diet: 'non_vegetarian',
    education: 'B.Ed', profession: 'School teacher', rasi: 'Mithunam', nakshatra: 'Ardra', hasPhoto: true,
    managedBy: 'family', about: 'Posted by her mother. Anitha teaches maths and loves Ilaiyaraaja songs.',
  }),
  bride({
    id: 'f-lavanya', siblings: { elderBrothers: 0, youngerBrothers: 1, elderSisters: 1, youngerSisters: 0 },
    name: 'Lavanya Sekar', age: 30, heightCm: 163, city: 'Coimbatore', community: 'Chettiar',
    languagesKnown: ['Tamil', 'English'], maritalStatus: 'never_married', diet: 'non_vegetarian',
    education: 'B.Com, CA', profession: 'Chartered accountant', rasi: 'Simmam', nakshatra: 'Purva Phalguni',
    hasPhoto: true, managedBy: 'self',
  }),
  bride({
    id: 'f-revathi', name: 'Revathi Srinivasan', age: 29, heightCm: 157, city: 'Chennai', community: 'Iyengar',
    languagesKnown: ['Tamil', 'English', 'Hindi'], maritalStatus: 'never_married', diet: 'vegetarian',
    education: 'LLB', profession: 'Lawyer', rasi: 'Kanni', nakshatra: 'Chitra', hasPhoto: false, managedBy: 'family',
    partnerReligion: 'same', partnerCaste: 'chosen', partnerCastes: ['Iyer'],
  }),
];

/**
 * Demo birth details for the pool, chosen so the horoscope engine gives each the rasi and nakshatra above.
 * Private: only the report service reads them (in Supabase, an Edge Function with RLS), never a screen.
 */
export const POOL_BIRTHS: Record<string, BirthDetails> = {
  'm-vignesh': { birthDate: '1994-12-23', birthTime: '05:31', birthPlace: 'Bengaluru, Karnataka, India', birthLatitude: 12.9716, birthLongitude: 77.5946, birthTimezone: 'Asia/Kolkata' },
  'm-arun': { birthDate: '1996-12-20', birthTime: '05:10', birthPlace: 'Chennai, Tamil Nadu, India', birthLatitude: 13.0827, birthLongitude: 80.2707, birthTimezone: 'Asia/Kolkata' },
  'm-rahul': { birthDate: '1997-12-25', birthTime: '05:45', birthPlace: 'Coimbatore, Tamil Nadu, India', birthLatitude: 11.0168, birthLongitude: 76.9558, birthTimezone: 'Asia/Kolkata' },
  'm-sathish': { birthDate: '1992-01-04', birthTime: '05:55', birthPlace: 'Madurai, Tamil Nadu, India', birthLatitude: 9.9252, birthLongitude: 78.1198, birthTimezone: 'Asia/Kolkata' },
  'm-harish': { birthDate: '1995-12-17', birthTime: '05:49', birthPlace: 'Chennai, Tamil Nadu, India', birthLatitude: 13.0827, birthLongitude: 80.2707, birthTimezone: 'Asia/Kolkata' },
  'm-prakash': { birthDate: '1998-12-24', birthTime: '05:38', birthPlace: 'Hyderabad, Telangana, India', birthLatitude: 17.385, birthLongitude: 78.4867, birthTimezone: 'Asia/Kolkata' },
  'm-dinesh': { birthDate: '1993-12-12', birthTime: '05:14', birthPlace: 'Tiruchirappalli, Tamil Nadu, India', birthLatitude: 10.7905, birthLongitude: 78.7047, birthTimezone: 'Asia/Kolkata' },
  'f-priyanka': { birthDate: '1999-01-04', birthTime: '05:55', birthPlace: 'Madurai, Tamil Nadu, India', birthLatitude: 9.9252, birthLongitude: 78.1198, birthTimezone: 'Asia/Kolkata' },
  'f-sneha': { birthDate: '2001-01-03', birthTime: '05:48', birthPlace: 'Hyderabad, Telangana, India', birthLatitude: 17.385, birthLongitude: 78.4867, birthTimezone: 'Asia/Kolkata' },
  'f-kavya': { birthDate: '1997-12-13', birthTime: '05:21', birthPlace: 'Bengaluru, Karnataka, India', birthLatitude: 12.9716, birthLongitude: 77.5946, birthTimezone: 'Asia/Kolkata' },
  'f-anitha': { birthDate: '1999-12-23', birthTime: '05:31', birthPlace: 'Chennai, Tamil Nadu, India', birthLatitude: 13.0827, birthLongitude: 80.2707, birthTimezone: 'Asia/Kolkata' },
  'f-lavanya': { birthDate: '1995-12-14', birthTime: '05:28', birthPlace: 'Coimbatore, Tamil Nadu, India', birthLatitude: 11.0168, birthLongitude: 76.9558, birthTimezone: 'Asia/Kolkata' },
  'f-revathi': { birthDate: '1997-01-03', birthTime: '05:48', birthPlace: 'Chennai, Tamil Nadu, India', birthLatitude: 13.0827, birthLongitude: 80.2707, birthTimezone: 'Asia/Kolkata' },
};

// ───────────── Upcoming weddings the seed personas are already attending ─────────────

function inDays(n: number) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * Weddings each seed persona has already scanned (and turned visibility on for), so "Kalyana Virunthu" has
 * something to show without scanning first. Dates are relative to today, so they always stay upcoming.
 */
export function seededWeddings(profileId: string): WeddingEvent[] {
  switch (profileId) {
    case 'p-meena':
      return [
        {
          id: 'evt-seed-kavitha', brideName: 'Kavitha Raghunathan', groomName: 'Surya Prakash',
          venueName: 'Sri Devi Kalyana Mandapam', venueAddress: 'T. Nagar, Chennai 600017', date: inDays(23), time: '07:30',
          coords: { latitude: 13.0418, longitude: 80.2341 }, visibleToOthers: true,
        },
        {
          id: 'evt-seed-nandhini', brideName: 'Nandhini Selvam', groomName: 'Gautham Krishnan',
          venueName: 'Kumaran Mahal', venueAddress: 'Avinashi Road, Coimbatore 641018', date: inDays(68), time: '09:00',
          coords: { latitude: 11.0168, longitude: 76.9558 }, visibleToOthers: true,
        },
      ];
    case 'p-karthik':
      return [
        {
          id: 'evt-seed-deepa', brideName: 'Deepa Mohan', groomName: 'Ashwin Rao',
          venueName: 'Palace Grounds, Gayathri Vihar', venueAddress: 'Jayamahal, Bengaluru 560006', date: inDays(41),
          time: '10:30', coords: { latitude: 13.0035, longitude: 77.5891 }, visibleToOthers: true,
        },
      ];
    case 'p-divya':
      return [
        {
          id: 'evt-seed-nandhini', brideName: 'Nandhini Selvam', groomName: 'Gautham Krishnan',
          venueName: 'Kumaran Mahal', venueAddress: 'Avinashi Road, Coimbatore 641018', date: inDays(68), time: '09:00',
          coords: { latitude: 11.0168, longitude: 76.9558 }, visibleToOthers: true,
        },
      ];
    default:
      return [];
  }
}
