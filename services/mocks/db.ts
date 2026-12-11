import type {
  ChartPlacement,
  SavedReport,
  ContactDetails,
  Account,
  BirthDetails,
  FamilyInvite,
  FamilyLink,
  Horoscope,
  InterestCategory,
  InterestTag,
  Profile,
  SentInterest,
  ConversationMessage,
} from '@/types/domain';

/**
 * In-memory stand-in for the Supabase database, used until Phase 5.
 * It resets on every app reload. Services are the only code that touches it.
 *
 * Seed personas (used in every phase's walkthrough, see PLAN.md §5):
 *   - Meena: bride who runs her own profile, with her mother Lakshmi linked as guardian
 *   - Karthik: groom on the app himself, no family linked
 *   - Ramesh: runs his daughter Divya's and his son Arvind's profiles alone; neither is on the app
 *     (shows the "Acting for" switcher)
 * Sign in as any of them with their email below and code 123456.
 */

/** Rasi and navamsa positions the horoscope engine calculates from the personas' demo birth details. */
const PERSONA_CHARTS: Record<string, ChartPlacement[]> = {
  'p-meena': [
    { body: 'Lagna', sign: 4, navamsa: 1 },
    { body: 'Sun', sign: 11, navamsa: 8 },
    { body: 'Moon', sign: 1, navamsa: 2 },
    { body: 'Mars', sign: 11, navamsa: 11 },
    { body: 'Mercury', sign: 11, navamsa: 10, retro: true },
    { body: 'Jupiter', sign: 10, navamsa: 11 },
    { body: 'Venus', sign: 10, navamsa: 6 },
    { body: 'Saturn', sign: 11, navamsa: 11 },
    { body: 'Rahu', sign: 4, navamsa: 4, retro: true },
    { body: 'Ketu', sign: 10, navamsa: 10, retro: true },
    { body: 'Maandi', sign: 2, navamsa: 10 },
  ],
  'p-karthik': [
    { body: 'Lagna', sign: 6, navamsa: 9 },
    { body: 'Sun', sign: 4, navamsa: 2 },
    { body: 'Moon', sign: 3, navamsa: 7 },
    { body: 'Mars', sign: 5, navamsa: 5 },
    { body: 'Mercury', sign: 4, navamsa: 8 },
    { body: 'Jupiter', sign: 7, navamsa: 6 },
    { body: 'Venus', sign: 4, navamsa: 2 },
    { body: 'Saturn', sign: 10, navamsa: 2, retro: true },
    { body: 'Rahu', sign: 6, navamsa: 7, retro: true },
    { body: 'Ketu', sign: 0, navamsa: 1, retro: true },
    { body: 'Maandi', sign: 6, navamsa: 8 },
  ],
  'p-divya': [
    { body: 'Lagna', sign: 0, navamsa: 2 },
    { body: 'Sun', sign: 9, navamsa: 9 },
    { body: 'Moon', sign: 11, navamsa: 10 },
    { body: 'Mars', sign: 5, navamsa: 11 },
    { body: 'Mercury', sign: 8, navamsa: 2 },
    { body: 'Jupiter', sign: 9, navamsa: 10 },
    { body: 'Venus', sign: 8, navamsa: 3 },
    { body: 'Saturn', sign: 11, navamsa: 5 },
    { body: 'Rahu', sign: 5, navamsa: 11, retro: true },
    { body: 'Ketu', sign: 11, navamsa: 5, retro: true },
    { body: 'Maandi', sign: 0, navamsa: 0 },
  ],
};

export const MOCK_OTP = '123456';

export interface MockDb {
  /** Sign-in identifier (email or +91 phone) → auth user id. */
  identities: Map<string, string>;
  accounts: Map<string, Account>;
  profiles: Map<string, Profile>;
  familyLinks: FamilyLink[];
  birthDetails: Map<string, BirthDetails>; // by profile id
  horoscopes: Map<string, Horoscope>; // by profile id
  interestTags: InterestTag[];
  profileInterests: Map<string, number[]>; // profile id → tag ids
  /** Shared shortlist per profile (everyone on the profile sees the same list): profile id → match ids. */
  shortlists: Map<string, string[]>;
  /** Matches a parent or well-wisher suggested: profile id → (match id → the account that suggested it). */
  suggestions: Map<string, Map<string, string>>;
  /** Contact details per profile, kept apart from profiles so no profile query can carry them. */
  contacts: Map<string, ContactDetails>;
  /** "Don't show", per person (a viewing choice): user id → (hidden profile id → when it was hidden). */
  hidden: Map<string, Map<string, string>>;
  sentInterests: SentInterest[];
  familyInvites: FamilyInvite[];
  /** Paid PDF reports, kept with the profile that bought them. */
  savedReports: SavedReport[];
  /** Notification ids each account has already seen (bell): user id → ids. */
  notificationsSeen: Map<string, Set<string>>;
  /** Conversations between families whose invite was accepted. */
  conversationMessages: ConversationMessage[];
}

let counter = 0;
export const newId = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${(counter++).toString(36)}`;
const now = () => new Date().toISOString();

// ───────────── Interest catalogue ─────────────

const tag = (category: InterestCategory, label: string, languages: string[] = []) => ({ category, label, languages });

const CATALOGUE = [
  tag('music_director', 'Ilaiyaraaja', ['Tamil', 'Telugu', 'Malayalam', 'Kannada']),
  tag('music_director', 'A.R. Rahman', ['Tamil', 'Hindi', 'Telugu']),
  tag('music_director', 'Anirudh Ravichander', ['Tamil', 'Telugu']),
  tag('music_director', 'Yuvan Shankar Raja', ['Tamil']),
  tag('music_director', 'Harris Jayaraj', ['Tamil', 'Telugu']),
  tag('music_director', 'Santhosh Narayanan', ['Tamil']),
  tag('music_director', 'G.V. Prakash Kumar', ['Tamil']),
  tag('music_director', 'D. Imman', ['Tamil']),
  tag('music_director', 'Devi Sri Prasad', ['Telugu', 'Tamil']),
  tag('music_director', 'Thaman S', ['Telugu']),
  tag('music_director', 'M.M. Keeravani', ['Telugu']),
  tag('music_director', 'Mani Sharma', ['Telugu']),
  tag('music_director', 'Vidyasagar', ['Malayalam', 'Tamil', 'Telugu']),
  tag('music_director', 'M. Jayachandran', ['Malayalam']),
  tag('music_director', 'Sushin Shyam', ['Malayalam']),
  tag('music_director', 'Arjun Janya', ['Kannada']),
  tag('music_director', 'V. Harikrishna', ['Kannada']),
  tag('music_director', 'Pritam', ['Hindi']),
  tag('music_director', 'Shankar–Ehsaan–Loy', ['Hindi']),
  tag('music_director', 'Vishal–Shekhar', ['Hindi']),
  tag('music_director', 'Amit Trivedi', ['Hindi']),
  tag('music_director', 'R.D. Burman', ['Hindi']),
  ...['Film songs', 'Melodies', 'Carnatic', 'Hindustani', 'Devotional', 'Folk', 'Western pop', 'Rock', 'Indie', 'Instrumental'].map(
    (l) => tag('music_type', l),
  ),
  ...['Family drama', 'Romance', 'Comedy', 'Action', 'Thriller', 'Horror', 'Sci-fi', 'Historical', 'Documentaries', 'Animation'].map(
    (l) => tag('movie_type', l),
  ),
  ...[
    'Reading', 'Travel', 'Cooking', 'Photography', 'Cricket', 'Fitness & yoga', 'Gardening', 'Dance',
    'Singing', 'Playing an instrument', 'Art & craft', 'Volunteering', 'Gaming', 'Temple visits',
  ].map((l) => tag('hobby', l)),
  // Chip groups from the competitor study (2026-12-11).
  ...['Writing', 'Cooking', 'Singing', 'Photography', 'Playing instruments', 'Painting', 'DIY crafts', 'Dancing', 'Kolam / Rangoli', 'Gardening'].map((l) => tag('creative', l)),
  ...['Movies', 'Music', 'Travelling', 'Reading', 'Sports', 'Social media', 'Gaming', 'Binge-watching', 'Biking', 'Shopping', 'Theatre and events', 'Stand-up comedy', 'Temple visits'].map((l) => tag('fun', l)),
  ...['Running', 'Cycling', 'Yoga and meditation', 'Walking', 'Working out', 'Trekking', 'Aerobics / Zumba', 'Swimming', 'Cricket', 'Badminton'].map((l) => tag('sport_fitness', l)),
  ...['Pets', 'Foodie', 'Vegan', 'News and politics', 'Social service', 'Entrepreneurship', 'Home decor', 'Investments', 'Fashion and beauty', 'Spirituality'].map((l) => tag('lifestyle', l)),
];

// ───────────── Seed ─────────────

function seed(): MockDb {
  const db: MockDb = {
    identities: new Map(),
    accounts: new Map(),
    profiles: new Map(),
    familyLinks: [],
    birthDetails: new Map(),
    horoscopes: new Map(),
    interestTags: CATALOGUE.map((t, i) => ({ id: i + 1, approved: true, ...t })),
    profileInterests: new Map(),
    shortlists: new Map(),
    suggestions: new Map(),
    contacts: new Map(),
    hidden: new Map(),
    sentInterests: [],
    familyInvites: [],
    savedReports: [],
    notificationsSeen: new Map(),
    conversationMessages: [],
  };
  const tagIds = (...labels: string[]) =>
    labels.map((l) => db.interestTags.find((t) => t.label === l)?.id).filter((x): x is number => x != null);

  const addAccount = (id: string, email: string, role: Account['role'], fullName: string) => {
    db.identities.set(email, id);
    db.accounts.set(id, { id, role, fullName, onboardingStep: 'done', createdAt: now() });
  };

  addAccount('u-meena', 'meena@demo.app', 'candidate', 'Meena Sundaram');
  addAccount('u-lakshmi', 'lakshmi@demo.app', 'family_guardian', 'Lakshmi Sundaram');
  addAccount('u-karthik', 'karthik@demo.app', 'candidate', 'Karthik Subramanian');
  addAccount('u-ramesh', 'ramesh@demo.app', 'family_guardian', 'Ramesh Krishnan');

  const base = { status: 'active' as const, blurPhotos: true, createdAt: now() };
  db.profiles.set('p-meena', {
    ...base, id: 'p-meena', candidateUserId: 'u-meena', createdBy: 'u-meena',
    fullName: 'Meena Sundaram', gender: 'female', maritalStatus: 'never_married', dateOfBirth: '1998-04-01',
    heightCm: 160, city: 'Chennai', religion: 'Hindu', community: 'Mudaliar', motherTongue: 'Tamil',
    languagesKnown: ['Tamil', 'English', 'Hindi'], diet: 'vegetarian', education: 'M.Arch',
    profession: 'Architect', employmentType: 'private', employer: 'Studio Lotus', workCity: 'Chennai',
    siblings: { elderBrothers: 1, youngerBrothers: 0, elderSisters: 0, youngerSisters: 1 },
    verifiedAt: '2026-11-25T11:00:00Z', // demo: Meena verified her identity (Karthik stays unverified)
  });
  db.profiles.set('p-karthik', {
    ...base, id: 'p-karthik', candidateUserId: 'u-karthik', createdBy: 'u-karthik',
    fullName: 'Karthik Subramanian', gender: 'male', maritalStatus: 'never_married', dateOfBirth: '1995-08-24',
    heightCm: 175, city: 'Bengaluru', religion: 'Hindu', motherTongue: 'Tamil',
    languagesKnown: ['Tamil', 'English', 'Kannada'], diet: 'vegetarian', education: 'B.E. Computer Science',
    profession: 'Product manager', employmentType: 'private', employer: 'Flipkart', workCity: 'Bengaluru',
    siblings: { elderBrothers: 0, youngerBrothers: 0, elderSisters: 1, youngerSisters: 0 },
  });
  db.profiles.set('p-divya', {
    ...base, id: 'p-divya', candidateUserId: null, createdBy: 'u-ramesh',
    fullName: 'Divya Ramesh', gender: 'female', maritalStatus: 'never_married', dateOfBirth: '1997-01-15',
    heightCm: 158, city: 'Coimbatore', religion: 'Hindu', community: 'Gounder', motherTongue: 'Tamil',
    languagesKnown: ['Tamil', 'English'], diet: 'non_vegetarian', education: 'MBBS',
    profession: 'Doctor', employmentType: 'government', employer: 'Coimbatore Medical College Hospital',
    workCity: 'Coimbatore',
    // Due for the quarterly "still looking?" check: Ramesh last opened the app 70 days ago, last asked 4 months ago.
    lastActiveAt: new Date(Date.now() - 70 * 86400_000).toISOString(),
    lastCheckAt: new Date(Date.now() - 120 * 86400_000).toISOString(),
    checkAnswer: 'still_looking',
  });

  // Ramesh's son: a second profile he runs, so the "Acting for" switcher has two to switch between.
  db.profiles.set('p-arvind', {
    ...base, id: 'p-arvind', candidateUserId: null, createdBy: 'u-ramesh',
    fullName: 'Arvind Ramesh', gender: 'male', maritalStatus: 'never_married', dateOfBirth: '1994-06-10',
    heightCm: 176, city: 'Chennai', religion: 'Hindu', community: 'Gounder', motherTongue: 'Tamil',
    languagesKnown: ['Tamil', 'English'], diet: 'non_vegetarian', educationLevel: 'Master’s degree', education: 'M.Tech',
    profession: 'Civil engineer', employmentType: 'government', employer: 'Chennai Metro Rail', workCity: 'Chennai',
    siblings: { elderBrothers: 0, youngerBrothers: 0, elderSisters: 0, youngerSisters: 1 },
    lastActiveAt: now(),
  });

  db.familyLinks.push(
    {
      id: 'fl-lakshmi', profileId: 'p-meena', guardianUserId: 'u-lakshmi', relationship: 'mother', status: 'active',
      relationshipLabel: 'Mother',
      about:
        'Meena is the calm one in our house. She designs homes for a living and still finds time to teach her ' +
        'cousins Carnatic songs on Sundays. She is close to both sides of the family and wants a partner who values that.',
    },
    {
      id: 'fl-ramesh', profileId: 'p-divya', guardianUserId: 'u-ramesh', relationship: 'father', status: 'active',
      relationshipLabel: 'Father',
      about:
        'Divya works long hours as a doctor at the government hospital and never complains. She is kind, ' +
        'practical and loves cooking for the whole family on festival days.',
    },
    {
      id: 'fl-ramesh-arvind', profileId: 'p-arvind', guardianUserId: 'u-ramesh', relationship: 'father', status: 'active',
      relationshipLabel: 'Father',
      about: 'Arvind builds metro stations for a living and still calls his grandmother every evening. Steady, patient and good with children.',
    },
  );

  // Demo birth details; the horoscopes are what the horoscope engine calculates from them.
  const personas: [string, BirthDetails, Horoscope][] = [
    ['p-meena', { birthDate: '1998-04-01', birthTime: '15:24', birthPlace: 'Chennai, Tamil Nadu, India', birthLatitude: 13.0827, birthLongitude: 80.2707, birthTimezone: 'Asia/Kolkata' },
      { rasi: 'Rishabam', nakshatra: 'Rohini', pada: 3, lagna: 'Simmam', doshas: [], source: 'engine' }],
    ['p-karthik', { birthDate: '1995-08-24', birthTime: '10:38', birthPlace: 'Bengaluru, Karnataka, India', birthLatitude: 12.9716, birthLongitude: 77.5946, birthTimezone: 'Asia/Kolkata' },
      { rasi: 'Kadagam', nakshatra: 'Pushya', pada: 4, lagna: 'Thulam', doshas: [], source: 'engine' }],
    ['p-divya', { birthDate: '1997-01-15', birthTime: '12:38', birthPlace: 'Coimbatore, Tamil Nadu, India', birthLatitude: 11.0168, birthLongitude: 76.9558, birthTimezone: 'Asia/Kolkata' },
      { rasi: 'Meenam', nakshatra: 'Revati', pada: 3, lagna: 'Mesham', doshas: [], source: 'engine' }],
    ['p-arvind', { birthDate: '1994-06-10', birthTime: '06:15', birthPlace: 'Coimbatore, Tamil Nadu, India', birthLatitude: 11.0168, birthLongitude: 76.9558, birthTimezone: 'Asia/Kolkata' },
      { rasi: 'Simmam', nakshatra: 'Magha', pada: 2, lagna: 'Rishabam', doshas: [], source: 'mock' }],
  ];
  for (const [id, birth, h] of personas) {
    db.birthDetails.set(id, birth);
    db.horoscopes.set(id, { ...h, chart: PERSONA_CHARTS[id] });
  }

  db.profileInterests.set('p-meena', tagIds('Ilaiyaraaja', 'A.R. Rahman', 'Melodies', 'Carnatic', 'Family drama', 'Romance', 'Reading', 'Travel'));
  db.profileInterests.set('p-karthik', tagIds('Ilaiyaraaja', 'Anirudh Ravichander', 'Film songs', 'Thriller', 'Comedy', 'Cricket', 'Travel', 'Photography'));
  db.profileInterests.set('p-arvind', tagIds('Ilaiyaraaja', 'Film songs', 'Action', 'Cricket', 'Travel'));
  db.profileInterests.set('p-divya', tagIds('A.R. Rahman', 'Devotional', 'Family drama', 'Cooking', 'Temple visits'));

  seedInvites(db);
  // Karthik saved Divya, so pausing or marrying her profile shows "No longer available" in his Favourites.
  db.shortlists.set('p-karthik', ['p-divya']);

  return db;
}

/**
 * Demo invites for Karthik, so the bell, the Invites screen and a conversation have something to show:
 * two brides' families waiting for his answer, and one accepted invite with a few messages.
 */
function seedInvites(db: MockDb) {
  const ago = (hours: number) => new Date(Date.now() - hours * 3600_000).toISOString();
  db.sentInterests.push(
    {
      id: 'int-kavya', fromProfileId: 'f-kavya', toProfileId: 'p-karthik', sentBy: 'demo-kavya-family',
      status: 'pending', reasons: ['Education and career suit each other'], createdAt: ago(2),
      note: 'Hi Karthik, I’m in Bengaluru too and work in tech. Our families seem to share the same values.',
    },
    {
      id: 'int-anitha', fromProfileId: 'f-anitha', toProfileId: 'p-karthik', sentBy: 'demo-anitha-family',
      status: 'pending', reasons: ['Similar family background and values'], createdAt: ago(26),
      note: 'Anitha’s amma here. She teaches maths in Chennai. We liked Karthik’s profile and would be happy to talk.',
    },
    {
      id: 'int-lavanya', fromProfileId: 'p-karthik', toProfileId: 'f-lavanya', sentBy: 'u-karthik',
      status: 'accepted', reasons: ['Our horoscopes match well'], createdAt: ago(72), respondedAt: ago(5),
      note: 'I liked how Lavanya writes about her work and her family. Would love for our families to talk.',
    },
  );
  // More for Karthik, so every Inbox tab (and its Filter) has something: one more waiting, one he accepted,
  // and one he sent that is still waiting.
  db.sentInterests.push(
    {
      id: 'int-priyanka', fromProfileId: 'f-priyanka', toProfileId: 'p-karthik', sentBy: 'demo-priyanka-family',
      status: 'pending', reasons: ['Our horoscopes match well'], createdAt: ago(50),
      note: 'Priyanka’s appa here. Her horoscope and Karthik’s match well. We would be glad to talk.',
    },
    {
      id: 'int-revathi', fromProfileId: 'f-revathi', toProfileId: 'p-karthik', sentBy: 'demo-revathi-family',
      status: 'accepted', reasons: ['Similar family background and values'], createdAt: ago(120), respondedAt: ago(100),
      note: 'Vanakkam from Revathi’s family in Chennai.',
    },
    {
      id: 'int-sneha', fromProfileId: 'p-karthik', toProfileId: 'f-sneha', sentBy: 'u-karthik',
      status: 'pending', reasons: ['Education and career suit each other'], createdAt: ago(30),
      note: 'Vanakkam. I work in Bengaluru and travel to Hyderabad often. Our families would be glad to talk.',
    },
  );
  const pairKey = ['f-lavanya', 'p-karthik'].sort().join('|');
  db.conversationMessages.push(
    {
      id: 'msg-1', pairKey, fromProfileId: 'f-lavanya', authorUserId: null, authorName: 'Sekar',
      authorLabel: 'Father', createdAt: ago(5),
      text: 'Vanakkam! We read Karthik’s profile and were happy to accept. Lavanya’s amma and I would like to talk.',
    },
    {
      id: 'msg-2', pairKey, fromProfileId: 'p-karthik', authorUserId: 'u-karthik', authorName: 'Karthik',
      authorLabel: 'Groom', createdAt: ago(4),
      text: 'Vanakkam, uncle. Thank you! Would a call with my parents this weekend suit you?',
    },
    {
      id: 'msg-3', pairKey, fromProfileId: 'f-lavanya', authorUserId: null, authorName: 'Sekar',
      authorLabel: 'Father', createdAt: ago(3),
      text: 'Sunday evening works well for us. Please share a time.',
    },
  );

  // Divya's profile is run by her father Ramesh (Divya has no account yet): one invite waiting for an answer,
  // one Ramesh sent that is still waiting, and one accepted with a conversation. When Divya joins, all of it is hers.
  db.sentInterests.push(
    {
      id: 'int-rahul-divya', fromProfileId: 'm-rahul', toProfileId: 'p-divya', sentBy: 'demo-rahul-family',
      status: 'pending', reasons: ['Similar family background and values'], createdAt: ago(6),
      note: 'Rahul’s appa here. We are also from Coimbatore and liked how Divya’s family describes her.',
    },
    {
      id: 'int-divya-arun', fromProfileId: 'p-divya', toProfileId: 'm-arun', sentBy: 'u-ramesh',
      status: 'pending', reasons: ['Education and career suit each other'], createdAt: ago(20),
      note: 'Divya is a doctor in Coimbatore. We liked Arun’s profile and would be glad to talk with your family.',
    },
    {
      id: 'int-divya-harish', fromProfileId: 'p-divya', toProfileId: 'm-harish', sentBy: 'u-ramesh',
      status: 'accepted', reasons: ['Similar family background and values'], createdAt: ago(80), respondedAt: ago(30),
      note: 'Vanakkam, Divya’s appa here. Harish’s love for cooking and temple visits sounds just like our home.',
    },
  );
  const divyaHarish = ['m-harish', 'p-divya'].sort().join('|');
  db.conversationMessages.push(
    {
      id: 'msg-dh-1', pairKey: divyaHarish, fromProfileId: 'm-harish', authorUserId: null, authorName: 'Padma',
      authorLabel: 'Mother', createdAt: ago(29),
      text: 'Vanakkam! Thank you for writing. We would be happy to talk. When is a good time to call?',
    },
    {
      id: 'msg-dh-2', pairKey: divyaHarish, fromProfileId: 'p-divya', authorUserId: 'u-ramesh', authorName: 'Ramesh',
      authorLabel: 'Father', createdAt: ago(28),
      text: 'Vanakkam. Saturday morning suits us. Divya will also join.',
    },
  );

  // Parents' numbers: other families see them masked, and in full once an invite between them is accepted.
  db.contacts.set('f-lavanya', { personName: 'Sekar Natarajan', relation: 'father', phone: '9840012345' });
  // Arun's family has one too, but Divya's invite to them is still waiting: masked.
  db.contacts.set('m-arun', { personName: 'Prakash Natesan', relation: 'father', phone: '9790011223' });
  db.contacts.set('m-harish', { personName: 'Padma Venkat', relation: 'mother', phone: '9884054321', work: 'School principal' });
  // Rahul's father, so Divya's side sees a masked number on his profile before any invite is accepted.
  db.contacts.set('m-rahul', { personName: 'Murugan Subramaniam', relation: 'father', phone: '9443067821' });
}

export const db: MockDb = seed();

/** Demo sign-ins shown on the sign-in screen in mock mode. */
export const DEMO_ACCOUNTS = [
  { email: 'meena@demo.app', label: 'Meena (bride, own profile)' },
  { email: 'lakshmi@demo.app', label: 'Lakshmi (Meena’s mother)' },
  { email: 'karthik@demo.app', label: 'Karthik (groom, no family linked)' },
  { email: 'ramesh@demo.app', label: 'Ramesh (runs Divya’s and Arvind’s profiles)' },
];
