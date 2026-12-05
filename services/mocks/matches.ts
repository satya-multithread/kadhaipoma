import type { Diet, Gender, MaritalStatus, PartnerCaste, PartnerReligion, WeddingEvent } from '@/types/domain';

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
  profession: string;
  rasi: string;
  nakshatra: string;
  hasPhoto: boolean;
  managedBy: 'self' | 'family';
  about?: string;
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
    id: 'm-vignesh', name: 'Vignesh Raman', age: 31, heightCm: 178, city: 'Bengaluru', community: 'Iyer',
    languagesKnown: ['Tamil', 'English', 'Kannada'], maritalStatus: 'never_married', diet: 'vegetarian',
    education: 'MD (Cardiology)', profession: 'Cardiologist', rasi: 'Simmam', nakshatra: 'Magha', hasPhoto: true,
    partnerReligion: 'same', partnerCaste: 'same',
    managedBy: 'family', about: 'Posted by his father. Vignesh is calm, loves Carnatic music and long drives.',
  }),
  groom({
    id: 'm-arun', name: 'Arun Prakash', age: 29, heightCm: 172, city: 'Chennai', community: 'Mudaliar',
    languagesKnown: ['Tamil', 'English'], maritalStatus: 'never_married', diet: 'non_vegetarian',
    education: 'B.Tech (IT)', profession: 'Software engineer', rasi: 'Mesham', nakshatra: 'Ashwini', hasPhoto: true,
    managedBy: 'self', about: 'Weekend cricketer, weekday coder. Close to my family in Mylapore.',
  }),
  groom({
    id: 'm-rahul', name: 'Rahul Mani', age: 28, heightCm: 170, city: 'Coimbatore', community: 'Gounder',
    languagesKnown: ['Tamil', 'English'], maritalStatus: 'never_married', diet: 'non_vegetarian',
    education: 'B.Com, CA', profession: 'Chartered accountant', rasi: 'Thulam', nakshatra: 'Swati', hasPhoto: false,
    managedBy: 'family',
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
    id: 'f-priyanka', name: 'Priyanka Natarajan', age: 27, heightCm: 162, city: 'Madurai', community: 'Pillai',
    languagesKnown: ['Tamil', 'English'], maritalStatus: 'never_married', diet: 'vegetarian',
    education: 'M.Sc (Statistics)', profession: 'Data scientist', rasi: 'Kadagam', nakshatra: 'Pushya', hasPhoto: true,
    managedBy: 'self', about: 'Bharatanatyam since I was six. Looking for someone who loves family get-togethers.',
  }),
  bride({
    id: 'f-sneha', name: 'Sneha Prabhu', age: 25, heightCm: 158, city: 'Hyderabad', community: 'Iyer',
    languagesKnown: ['Tamil', 'Telugu', 'English'], maritalStatus: 'never_married', diet: 'vegetarian',
    education: 'MBBS', profession: 'Doctor', rasi: 'Meenam', nakshatra: 'Revati', hasPhoto: false, managedBy: 'family',
  }),
  bride({
    id: 'f-kavya', name: 'Kavya Shankar', age: 28, heightCm: 165, city: 'Bengaluru', community: 'Mudaliar',
    languagesKnown: ['Tamil', 'English', 'Kannada'], maritalStatus: 'never_married', diet: 'vegetarian',
    education: 'B.E. (ECE)', profession: 'Software engineer', rasi: 'Rishabam', nakshatra: 'Rohini', hasPhoto: true,
    managedBy: 'self',
  }),
  bride({
    id: 'f-anitha', name: 'Anitha Ravi', age: 26, heightCm: 160, city: 'Chennai', community: 'Gounder',
    languagesKnown: ['Tamil', 'English'], maritalStatus: 'never_married', diet: 'non_vegetarian',
    education: 'B.Ed', profession: 'School teacher', rasi: 'Mithunam', nakshatra: 'Ardra', hasPhoto: true,
    managedBy: 'family', about: 'Posted by her mother. Anitha teaches maths and loves Ilaiyaraaja songs.',
  }),
  bride({
    id: 'f-lavanya', name: 'Lavanya Sekar', age: 30, heightCm: 163, city: 'Coimbatore', community: 'Chettiar',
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
