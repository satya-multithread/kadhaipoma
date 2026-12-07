# Kadhaipoma — Build Plan

Status: **draft for review** (revised 2026-11-29). No screens get built from this until it's approved.
Rules for working on the code are in `CLAUDE.md`. The founder's product idea is in `docs/PRODUCT_IDEA.md`.

Stack: Expo SDK 58 · Expo Router · TypeScript (strict) · Supabase (Postgres, Auth, Storage, Realtime, Edge Functions).

## What we're building

1. **A family-led matrimony platform.** People sign up either as the bride/groom (**candidate**) or as a parent
   or guardian (**family_guardian**) on their behalf. Linking the two with an invite code is welcome but
   **never required**. It includes chat-bot onboarding, rich biodata, a horoscope generated from birth details,
   photos blurred until an interest is accepted, discovery, shortlists, family recommendations, interests, a
   **family group chat** and a **one-to-one chat** between bride and groom.
2. **The unique feature on top:** anyone on a profile (the candidate or a parent) scans the invitation to an
   upcoming **wedding** they've been invited to: a family member's, a friend's, a colleague's, anyone's. The
   invitation can be a printed card or a digital one (image/PDF), but it must be a **real, in-person wedding**.
   We read the couple, venue, date and time, and create a map-pinned event. Singles attending the same wedding,
   and their families, can see each other if they opt in, and get introduced there, among people they both know.
   **v1 is weddings only.** Other events (for example a baby shower) get added after launch, based on feedback.

---

## 0. Where we are today

The v0 prototype runs on mock data: chat-bot onboarding, birth details → horoscope, invitation scan → event, and
singles attending the same wedding. It lives in `src/app`, `src/components`, etc.

The rules want routes in `app/` at the project root, with `components/`, `services/` and `types/` next to it.
**Expo Router uses `src/app` whenever that folder exists**, so Phase 1 starts by moving the code. All v0 features
carry forward. The bot's first question, "Who is this profile for? Myself / My son / My daughter / …", now also
decides the role: "Myself" → candidate, anything else → family_guardian (with the relationship recorded).

---

## 1. Roles and who can do what

Each signed-in person has one **account** with one role. A **profile** is one bride's or groom's biodata. It can
be run by:
- **the candidate alone**,
- **one or more guardians alone** (the candidate never joins), or
- **both**, once linked with an invite code (either side can send the code).

A guardian can run more than one profile (for example, two children). The app keeps an **"acting for"** profile,
with a switcher in the header that appears only once there are two profiles. A parent adds the next child from
Settings → Account ("Add another son or daughter").

**The decision rule (`can_decide_for`):** if the candidate is on the app, the **candidate** sends interests and
accepts or declines. If the candidate isn't on the app, the **linked guardians** decide.

| Action | Candidate | Guardian, candidate **is** on the app | Guardian, candidate **not** on the app |
|---|---|---|---|
| Create / edit biodata, photos, preferences, blur toggle | ✅ | ✅ | ✅ |
| Browse discovery, view profiles | ✅ | ✅ | ✅ |
| Shortlist (shared by everyone on the profile) | ✅ | ✅ | ✅ |
| **Recommend to candidate** with a private note | — | ✅ | — (no one to recommend to) |
| **Send interest** | ✅ | ❌ recommends instead | ✅ |
| **Accept / decline** an incoming interest | ✅ final say | ❌ can see it | ✅ |
| Scan an invitation / add an event for the profile | ✅ | ✅ | ✅ |
| Event visibility toggle, "who from the family is coming" | ✅ | ✅ | ✅ |
| Full photos + contact details of the other side | after acceptance | after acceptance | after acceptance |
| **Family group chat** (everyone on both profiles) | ✅ | ✅ | ✅ |
| **One-to-one chat** (bride ↔ groom) | ✅ when the other candidate is on the app too | ❌ private | ❌ |
| Invite family members / the candidate | invite guardians, remove guardians | invite the candidate and other guardians | invite the candidate and other guardians |
| Exact birth date/time/place | ✅ | ✅ | ✅ (nobody outside the profile sees it) |

**Friends and well-wishers** (invited as "Friend / well-wisher", relationship `other`) can **view the profile and
recommend** (they shortlist, and later recommend with a note). They can't edit the biodata, invite others, or send,
accept or decline interests, whether or not the candidate is on the app (founder, 2026-12-06). `isWellWisher()` in
`services/permissions.ts`; RLS must do the same.

**What outsiders can see:**

| Data | Visible to |
|---|---|
| Biodata, horoscope summary, photo thumbnails (tiny, blurred) | any signed-in user, once the profile is published and neither side has blocked the other |
| **Full photos** | everyone if the family chose "Everyone" (`photoVisibility`, stored as `blur_photos = false`); otherwise **only after an interest is accepted** (the default) |
| **Contact details** (including a family contact person) | only after an interest is accepted |
| **Income** (monthly salary for jobs, yearly income for business/self-employed, as a band; optional) | only the two families of an accepted interest (either direction), never the feed or event lists. Phase 5: a separate `profile_private` table behind RLS |
| Events a profile is attending | only people on profiles attending **the same event** |
| **Who's attending an event** | only attendees of the same event, only rows with visibility on, and only if **your** profile is visible there too; open until **30 days after the wedding** |
| Invitation images | the person who scanned it. Deleted after the event is confirmed |
| Recommendations and their notes | only the people on that profile, never the other side |

The client mirrors these rules in `services/permissions.ts`. **Supabase RLS enforces them** (§3.3).

---

## 1b. Profile data: what we ask, and when

The rules:
- **Onboarding asks only what's critical for finding a match** (about 4–5 minutes). Everything else is optional
  and comes later from a "Complete your profile" meter, so nobody quits halfway through a long form.
- **Only ask what a family would openly discuss.** Profiles are often filled in, or read, with parents present.
  Habits like **smoking and drinking** are left out completely: families reject on them outright, so nearly
  everyone gives a false answer, and the field would only mislead. The same test applies to any new field: if
  people wouldn't answer it honestly in front of their parents, we don't ask it. Those topics are for the
  one-to-one chat.
- The wording adapts to who is filling it in ("Where do you work?" vs "Where does your daughter work?").

### Asked during onboarding (essential)

> **Split in two (founder, 2026-12-06).** Sign-up asks only who the profile is for, the name(s) and bride/groom
> (questions 1–5 below), then birth details and the horoscope, then shows matches. The rest of the essentials
> (marital status onwards, plus the interests screen) are asked by **"Finish the profile"** (`app/finish-profile.tsx`)
> the first time someone sends an interest or scans a wedding invitation, or from the banner on Matches.
> Until then the profile can browse and shortlist but not send interests or join a wedding (`hasFullDetails` in
> `services/profiles.ts`; `sendInterest` enforces it, and Phase 5's RPC must too). Matching treats missing
> preferences as "any", so the feed isn't narrowed by religion or caste until they're answered.
>
> **The chat is forgiving (founder, 2026-12-06).** Tapping any earlier answer changes just that answer and carries
> on; answers are saved after each one (`services/chatDrafts.ts`), so leaving halfway resumes where they stopped.
> Education is a tap choice (`EDUCATION_LEVELS`) plus an optional degree. Typed answers are checked: names and
> towns must be letters, "na"/"test"/digits are re-asked, and work words typed as a degree ("business") are
> re-asked once (sending it again accepts it). After work, **income** is asked as a band: monthly salary for a job,
> yearly income for business/self-employed, with "Prefer not to say now". It is private (see §1).

**1. The bot**: one question at a time, with tap-to-answer chips wherever possible.

| # | Question | Field | Input |
|---|---|---|---|
| 1 | Who is this profile for? | role + relationship | chips: Myself / My son / My daughter / My brother / My sister / A relative |
| 1a | *(family only)* And what's your name? · Are you the father or the mother? *(son/daughter only)* | `accounts.full_name`, `family_links.relationship` | text · chips |
| 2 | Full name | `full_name` | text |
| 3 | Bride or groom? *(skipped when "my son/daughter/brother/sister" already says it)* | `gender` | chips |
| 4 | Marital status | `marital_status` | chips: Never married / Divorced / Widowed / Awaiting divorce |
| 5 | Religion | `religion` | chips |
| 6 | Community / caste *(skippable)* | `community` | text with suggestions |
| 6a | Sub-caste *(optional, only if a caste was given)* | `sub_caste` | text |
| 6b | Matches from the same religion only, or any? | `partner_religion` | chips: "Hindu only" / Any religion |
| 6c | *(only if a caste was given)* Caste: only theirs, caste no bar, or a few castes | `partner_caste`, `partner_castes` | chips, then text (comma-separated) for "a few castes" |
| 7 | Mother tongue | `mother_tongue` | chips |
| 8 | **Languages known** | `languages_known` | **multi-select** chips (Tamil, English, Hindi, Telugu, Kannada, Malayalam, …) |
| 9 | City they live in | `city` | text with suggestions |
| 10 | Highest education | `education` | text |
| 11 | **Where do they work?** | `employment_type` | chips: Private company / Government / Own business / Self-employed / Not working |
| 11a | Which company / department? *(or business name)* | `employer` | text |
| 11b | And what's their role? | `profession` | text (e.g. "Software engineer") |
| 11c | Which city is the work in? | `work_city` | text, with "Same — Chennai" / "Works remotely" quick replies |
| 13 | Height | `height_cm` | text: understands 5'6", 5 6, 168 cm |
| 14 | Food preference | `diet` | chips |

**2. Birth details**: the phone's own date and time pickers (read back in words), and a place search that resolves
to a town with latitude, longitude and time zone → horoscope (v0 flow).

**3. Interests, one screen of tappable chips** (about 30 seconds, skippable, up to 5 per row):

| Category | Examples (curated list, searchable, "Other" allowed) |
|---|---|
| **Favourite music directors** | Ilaiyaraaja, A.R. Rahman, Anirudh Ravichander, Yuvan Shankar Raja, Harris Jayaraj, Santhosh Narayanan, G.V. Prakash, Devi Sri Prasad, Thaman S, M.M. Keeravani, Pritam, Shankar–Ehsaan–Loy … |
| **Music they enjoy** | film songs, melodies, Carnatic, Hindustani, devotional, folk, Western pop, rock, indie |
| **Movies they like** | family drama, romance, comedy, action, thriller, horror, sci-fi, historical, documentaries |
| **Hobbies** | reading, travel, cooking, photography, sports, fitness/yoga, gardening, dance, singing/instrument, art, volunteering, gaming |

**4. Photos, optional** (upload, blur toggle) and **4 quick partner preferences**: age range,
religion/community, marital status, location.

**Photo rule:** a profile can be published **without a photo**. A photo becomes **required only for meeting at an
event**: sending an interest from an event page needs one, because without a photo nobody can find you at the
venue. At that moment the app asks "Add a photo so they can recognise you at the wedding", with the upload right
there, then sends the interest. The person **accepting** doesn't need a photo.

### Added later ("Complete your profile" meter, all optional)
- **Family:** family type, father's and mother's occupation, siblings, native place, family values, about the family.
- **Career extras:** annual income band, job title details.
- **About:** a few lines in their own words.
- **More interests:** sports & fitness, food, travel.
- **For divorced/widowed:** children (none / living with me / not living with me).
- **Community details**, shown only where relevant: sub-caste, gothram.
- **Fuller partner preferences:** height, languages, education, diet, which ones are must-haves.
- **Contacts:** phone, email, WhatsApp, family contact person (revealed only after acceptance).

### How matching uses this data

When one profile looks at another, the match is worked out in two steps:

1. **Must-haves (two-way).** Partner preferences marked as must-haves filter first: age, religion, marital status,
   and any others the family marks. Both sides' must-haves have to pass, not just the viewer's.
2. **Compatibility score (0–100),** with the reasons shown as chips on the card:

| Part | Weight | Example chip |
|---|---|---|
| Fit with each other's preferences (both directions) | 35 | "Fits what your family is looking for" |
| **Interests in common** (music directors, music, movies, hobbies) | 25 | "Both love Ilaiyaraaja" · "Both like thrillers" |
| **Languages in common** | 10 | "Both speak Tamil & English" |
| Horoscope porutham (only if both have one; can be switched off) | 15 | "8/10 porutham" |
| Food preference | 5 | "Both vegetarian" |
| Same city / work city | 10 | "Both work in Chennai" |

Being at the same wedding isn't part of the score. It shows as its own badge ("At Priya &
Arjun's wedding"), and those profiles get the "At your upcoming weddings" strip in Discover. The weights live in one
config file so they're easy to tune.

---

## 2. Packages

Every package below goes in with `npx expo install <package>` (CLAUDE.md rule). Already installed from v0:
`expo-router`, `expo-image-picker`, `expo-linking`, `expo-constants`, `react-native-safe-area-context`,
`react-native-screens`, `@react-native-community/datetimepicker`, `react-native-maps`, `react-native-web`, `react-dom`.

| Package | Why | Phase |
|---|---|---|
| `zod` | One schema per form and per invitation extraction; validates mock and server data the same way | 1 |
| `expo-image` | Fast cached images; renders blurred thumbnails (`blurRadius`) | 2 |
| `expo-image-manipulator` | Resizes and compresses photos before upload, and makes the tiny thumbnail used as the blurred copy; also shrinks invitation photos before parsing | 2 |
| `expo-clipboard` | "Copy invite code" when sharing a family invite | 2 |
| `jest-expo`, `jest`, `@types/jest` | Unit tests for `permissions.ts`, event de-duplication and other pure logic | 3 |
| `expo-document-picker` | Pick **PDF** invitations (many digital invites arrive on WhatsApp as PDFs) | 4 |
| `@supabase/supabase-js` | Database, auth, storage, realtime client | 5 |
| `expo-secure-store` | Keychain/Keystore. Holds the key that encrypts the saved session | 5 |
| `expo-sqlite` | Its key-value store holds the encrypted session. A Supabase session is bigger than SecureStore's ~2 KB limit, so it can't go in SecureStore directly | 5 |
| `aes-js`, `@types/aes-js` | Encrypts the session blob with the SecureStore key | 5 |
| `expo-crypto` | Secure random bytes for that key | 5 |
| `@tanstack/react-query` | Server-state cache: lists, refetch on focus, optimistic "send interest" / "accept" | 5 |

Sharing an invite code uses React Native's built-in `Share` API, so it needs no package.
Later (§6): `expo-notifications` + `expo-device` (push), `expo-location` (optional event check-in).

Not installed in the app:
- **Supabase CLI**: run it on demand with `npx supabase@latest <command>` for `init`, `start` (local stack, needs
  Docker), `migration new`, `db reset`, `gen types`.
- `react-native-url-polyfill`: add it only if `supabase-js` throws URL errors at runtime.

Environment (`.env`, git-ignored):
```
EXPO_PUBLIC_SUPABASE_URL=...
EXPO_PUBLIC_SUPABASE_ANON_KEY=...   # public by design; RLS protects the data
```
Services run in mock mode when these are unset. The keys for the vision LLM, the astrology API, Google Maps and
the SMS provider live only in Supabase secrets.

---

## 3. Supabase database

### 3.1 Tables at a glance

`profiles` holds **bride/groom biodata**, not "one row per user", because a guardian has an account but no
biodata. Per-user data lives in `accounts`.

| Table | One row per | Purpose |
|---|---|---|
| `accounts` | signed-in person | `role`, name, relationship label |
| `profiles` | bride/groom | biodata incl. marital status, languages known, work (type, employer, city); `candidate_user_id` (**null if the candidate isn't on the app**), `status`, `blur_photos` |
| `family_links` | guardian ↔ profile | relationship (father, mother…), active/revoked |
| `invites` | invite code | links a candidate or guardian to a profile; single use, expires |
| `partner_preferences` | profile | age/height ranges, marital status, religions, communities, languages, cities, education, diets, which are must-haves |
| `interest_tags` | interest option | curated catalogue: music directors, music types, movie types, hobbies, sports, food, travel |
| `profile_interests` | profile × interest | what each profile picked; used for "interests in common" |
| `profile_contacts` | profile | a **parent's or guardian's** name, relation and mobile (founder, 2026-12-07: never the bride/groom's own, no email). Others see it masked to the last 2 digits; in full after acceptance |
| `hidden_profiles` | user | "Don't show": profiles one person hid from their own view, when |
| `profile_photos` | photo | full + thumbnail storage paths, order |
| `birth_details` | profile | exact DOB, time, place. **Only people on the profile** |
| `horoscopes` | profile | rasi, nakshatra, pada, lagna, doshas (the shareable summary) |
| `events` | wedding (more types after launch) | type, title, couple, venue, location, start/end, `dedupe_key` |
| `invitation_scans` | scan | who scanned, for which profile, image path, extracted fields, confidence |
| `event_attendees` | profile × event | `visible` (opt-in), whether the bride/groom is going, which family members are going |
| `shortlists` | saved profile | shared by everyone on the profile |
| `recommendations` | guardian → own candidate | suggested profile + private note |
| `matches` | interest between two profiles | `pending` → `accepted`/`declined`/`withdrawn`/`expired`; `source` = discover or event |
| `chat_threads` | room per accepted match | `kind` = `families` (group) or `couple` (one-to-one) |
| `messages` | chat message | `thread_id`, sender account |
| `thread_reads` | user × thread | last read time, for unread badges |
| `blocks`, `reports` | safety | blocked profiles disappear everywhere, including events |

### 3.2 Schema (first migration, `supabase/migrations/0001_core.sql`)

```sql
-- Enums
create type public.user_role             as enum ('candidate', 'family_guardian');
create type public.profile_status        as enum ('draft', 'active', 'paused', 'hidden');
create type public.link_status           as enum ('active', 'revoked');
create type public.match_status          as enum ('pending', 'accepted', 'declined', 'withdrawn', 'expired');
create type public.match_source          as enum ('discover', 'event');
create type public.recommendation_status as enum ('new', 'seen', 'interest_sent', 'passed');
create type public.thread_kind           as enum ('families', 'couple');
-- v1: weddings only. Later types (e.g. 'baby_shower') are added after launch with
--   alter type public.event_type add value '…';  — no other schema change needed.
create type public.event_type            as enum ('wedding');
create type public.scan_status           as enum ('parsed', 'confirmed', 'discarded');

-- ───────────── People & profiles ─────────────

create table public.accounts (
  id          uuid primary key references auth.users(id) on delete cascade,
  role        public.user_role not null,
  full_name   text not null,
  onboarding_step text not null default 'basics'
              check (onboarding_step in ('basics', 'birth', 'interests', 'done')),  -- the root gate routes on this
  created_at  timestamptz not null default now()
);

-- Bride/groom biodata. Can be created by a guardian before (or without) the candidate joining.
create table public.profiles (
  id                  uuid primary key default gen_random_uuid(),
  candidate_user_id   uuid unique references public.accounts(id) on delete set null,  -- null = candidate not on the app
  created_by          uuid not null references public.accounts(id),
  status              public.profile_status not null default 'draft',
  -- basics
  -- basics (onboarding)
  full_name           text not null,
  gender              text not null check (gender in ('female', 'male')),
  marital_status      text not null check (marital_status in ('never_married', 'divorced', 'widowed', 'awaiting_divorce')),
  date_of_birth       date,                      -- set at the birth step; age is computed, never stored
  check (status = 'draft' or date_of_birth is not null),   -- required before a profile is published
  height_cm           smallint check (height_cm between 120 and 230),
  city                text,
  state               text,
  country             text not null default 'IN',
  -- background & languages (onboarding)
  religion            text,
  community           text,
  sub_caste           text,
  partner_religion    text not null default 'any' check (partner_religion in ('same', 'any')),
  partner_caste       text not null default 'any' check (partner_caste in ('same', 'any', 'chosen')),
  partner_castes      text[] not null default '{}',  -- with 'chosen': castes besides their own
  mother_tongue       text,
  languages_known     text[] not null default '{}',
  diet                text check (diet in ('vegetarian', 'eggetarian', 'non_vegetarian', 'vegan')),
  -- education & work (onboarding)
  education           text,
  profession          text,                      -- "Software engineer"
  employment_type     text check (employment_type in ('private', 'government', 'business', 'self_employed', 'not_working')),
  employer            text,                      -- "Where do you work?" company / organisation
  work_city           text,
  -- optional, added later
  income_band         text,
  -- deliberately NOT collected: smoking, drinking and similar habits (see §1b)
  children            text check (children in ('none', 'living_with_me', 'not_living_with_me')),
  gothram             text,
  native_place        text,
  values_note         text,
  family_type         text check (family_type in ('nuclear', 'joint', 'other')),
  father_occupation   text,
  mother_occupation   text,
  siblings            text,
  family_about        text,
  about               text,
  -- privacy
  blur_photos         boolean not null default true,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create table public.family_links (
  id                uuid primary key default gen_random_uuid(),
  profile_id        uuid not null references public.profiles(id) on delete cascade,
  guardian_user_id  uuid not null references public.accounts(id) on delete cascade,
  relationship      text not null check (relationship in ('father', 'mother', 'sibling', 'relative', 'other')),
  status            public.link_status not null default 'active',
  created_at        timestamptz not null default now(),
  unique (profile_id, guardian_user_id)
);

create table public.invites (
  code          text primary key,                       -- 8 chars, made by the create_invite() RPC
  profile_id    uuid not null references public.profiles(id) on delete cascade,
  invited_role  public.user_role not null,              -- invite the candidate, or invite a guardian
  relationship  text,                                   -- for guardian invites: 'mother', 'father', …
  created_by    uuid not null references public.accounts(id),
  expires_at    timestamptz not null default now() + interval '7 days',
  redeemed_by   uuid references public.accounts(id),
  redeemed_at   timestamptz
);

create table public.partner_preferences (
  profile_id        uuid primary key references public.profiles(id) on delete cascade,
  age_min           smallint, age_max smallint,
  height_min_cm     smallint, height_max_cm smallint,
  marital_statuses  text[] not null default '{never_married}',
  religions         text[] not null default '{}',
  communities       text[] not null default '{}',
  mother_tongues    text[] not null default '{}',
  languages         text[] not null default '{}',   -- "should speak at least one of"
  cities            text[] not null default '{}',
  education_levels  text[] not null default '{}',
  diets             text[] not null default '{}',
  must_haves        text[] not null default '{age,religion,marital_status}',  -- which of the above are hard filters
  notes             text
);

-- Curated interest catalogue (seeded; new entries added without an app release)
create table public.interest_tags (
  id          smallint generated always as identity primary key,
  category    text not null check (category in ('music_director', 'music_type', 'movie_type', 'hobby',
                                                 'sport_fitness', 'food', 'travel')),
  label       text not null,                  -- "Ilaiyaraaja", "Thriller", "Photography"
  languages   text[] not null default '{}',   -- e.g. a music director's film industries, for sorting suggestions
  approved    boolean not null default true,  -- "Other" entries typed by users start unapproved
  unique (category, label)
);

create table public.profile_interests (
  profile_id  uuid references public.profiles(id) on delete cascade,
  tag_id      smallint references public.interest_tags(id) on delete cascade,
  primary key (profile_id, tag_id)
);

create table public.profile_contacts (
  profile_id   uuid primary key references public.profiles(id) on delete cascade,
  person_name  text not null,                                   -- e.g. "Ramesh Krishnan"
  relation     text not null check (relation in ('father','mother','guardian')),
  phone        text not null,                                   -- 10-digit Indian mobile
  work         text                                             -- optional; else father's/mother's occupation
);
-- Other families never read this table: the contact_card(viewer, other) RPC returns name, relation and
-- '+91 ***** ***21', or the full number when an accepted interest joins the two profiles.

create table public.profile_photos (
  id          uuid primary key default gen_random_uuid(),
  profile_id  uuid not null references public.profiles(id) on delete cascade,
  full_path   text not null,   -- storage: profile-photos/{profile_id}/full/{id}.jpg
  thumb_path  text not null,   -- storage: profile-photos/{profile_id}/thumb/{id}.jpg (~32px wide = the blurred copy)
  position    smallint not null default 0,
  created_at  timestamptz not null default now()
);

create table public.birth_details (           -- only people on the profile
  profile_id    uuid primary key references public.profiles(id) on delete cascade,
  birth_date    date not null,
  birth_time    time not null,
  birth_place   text not null,
  latitude      double precision not null,
  longitude     double precision not null,
  timezone      text not null              -- IANA, e.g. Asia/Kolkata
);

create table public.horoscopes (              -- shareable summary
  profile_id    uuid primary key references public.profiles(id) on delete cascade,
  rasi          text not null,
  nakshatra     text not null,
  pada          smallint not null check (pada between 1 and 4),
  lagna         text not null,
  doshas        jsonb not null default '[]',
  provider      text not null,
  generated_at  timestamptz not null default now()
);

-- ───────────── ⭐ Invitations & events ─────────────

create table public.events (
  id             uuid primary key default gen_random_uuid(),
  event_type     public.event_type not null,
  title          text not null,                -- "Priya & Arjun's wedding"
  host_names     text[] not null default '{}', -- bride & groom, or the hosts
  venue_name     text not null,
  venue_address  text,
  place_id       text,                         -- Google Places id, for "Open in Google Maps"
  latitude       double precision not null,
  longitude      double precision not null,
  starts_at      timestamptz not null,
  ends_at        timestamptz,
  dedupe_key     text not null unique,         -- normalised hosts + date + venue area (see Phase 4)
  created_by     uuid not null references public.accounts(id),
  created_at     timestamptz not null default now()
);

create table public.invitation_scans (
  id            uuid primary key default gen_random_uuid(),
  scanned_by    uuid not null references public.accounts(id) on delete cascade,
  profile_id    uuid not null references public.profiles(id) on delete cascade,  -- which bride/groom this is for
  image_path    text,                          -- storage: invitations/{scanned_by}/{id}.jpg — deleted after confirm
  extracted     jsonb not null,                -- what the parser read, before the user's edits
  confidence    real not null,
  status        public.scan_status not null default 'parsed',
  event_id      uuid references public.events(id) on delete set null,
  created_at    timestamptz not null default now()
);

create table public.event_attendees (
  event_id            uuid references public.events(id) on delete cascade,
  profile_id          uuid references public.profiles(id) on delete cascade,
  visible             boolean not null default false,  -- "show this profile to other families at this event"
  candidate_attending boolean not null default true,   -- is the bride/groom going in person?
  family_attending    text,                            -- "Mother & father", "Family of 4"
  relation_to_hosts   text,                            -- "How do you know the couple?": bride's family, groom's
                                                       -- family, friend, colleague, neighbour, family friend, other
  added_by            uuid not null references public.accounts(id),
  joined_at           timestamptz not null default now(),
  primary key (event_id, profile_id)
);

-- ───────────── Shortlists, recommendations, matches ─────────────

create table public.shortlists (
  for_profile_id         uuid references public.profiles(id) on delete cascade,
  shortlisted_profile_id uuid references public.profiles(id) on delete cascade,
  added_by               uuid not null references public.accounts(id),
  created_at             timestamptz not null default now(),
  primary key (for_profile_id, shortlisted_profile_id)
);

-- "Don't show" (founder, 2026-12-07): a viewing choice of one person. The feed, Favourites and attendee RPCs skip
-- the caller's hidden ids. It never changes interests: theirs still arrive, ours stay.
create table public.hidden_profiles (
  user_id     uuid references public.accounts(id) on delete cascade,
  hidden_id   uuid references public.profiles(id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (user_id, hidden_id)
);

create table public.recommendations (
  id                     uuid primary key default gen_random_uuid(),
  for_profile_id         uuid not null references public.profiles(id) on delete cascade,  -- our bride/groom
  recommended_profile_id uuid not null references public.profiles(id) on delete cascade,
  recommended_by         uuid not null references public.accounts(id),
  note                   text check (char_length(note) <= 500),   -- private to our side
  status                 public.recommendation_status not null default 'new',
  created_at             timestamptz not null default now(),
  unique (for_profile_id, recommended_profile_id, recommended_by)
);

create table public.matches (
  id                 uuid primary key default gen_random_uuid(),
  from_profile_id    uuid not null references public.profiles(id) on delete cascade,
  to_profile_id      uuid not null references public.profiles(id) on delete cascade,
  status             public.match_status not null default 'pending',
  source             public.match_source not null default 'discover',
  event_id           uuid references public.events(id) on delete set null,   -- set when source = 'event'
  recommendation_id  uuid references public.recommendations(id) on delete set null,
  sent_by            uuid not null references public.accounts(id),   -- must pass can_decide_for(from)
  intro_message      text check (char_length(intro_message) <= 300),
  responded_by       uuid references public.accounts(id),            -- must pass can_decide_for(to)
  created_at         timestamptz not null default now(),
  responded_at       timestamptz,
  check (from_profile_id <> to_profile_id),
  check ((source = 'event') = (event_id is not null))
);
-- one live connection per pair, whichever side sent it
create unique index matches_pair_uniq on public.matches
  (least(from_profile_id, to_profile_id), greatest(from_profile_id, to_profile_id))
  where status in ('pending', 'accepted');

-- ───────────── Chat ─────────────

create table public.chat_threads (
  id          uuid primary key default gen_random_uuid(),
  match_id    uuid not null references public.matches(id) on delete cascade,
  kind        public.thread_kind not null,     -- 'families' = group, 'couple' = one-to-one
  created_at  timestamptz not null default now(),
  unique (match_id, kind)
);

create table public.messages (
  id              bigint generated always as identity primary key,
  thread_id       uuid not null references public.chat_threads(id) on delete cascade,
  sender_user_id  uuid not null references public.accounts(id),
  body            text not null check (char_length(body) between 1 and 4000),
  created_at      timestamptz not null default now()
);
create index messages_thread_time on public.messages (thread_id, created_at desc);

create table public.thread_reads (
  thread_id     uuid references public.chat_threads(id) on delete cascade,
  user_id       uuid references public.accounts(id) on delete cascade,
  last_read_at  timestamptz not null default now(),
  primary key (thread_id, user_id)
);

-- ───────────── Safety ─────────────

create table public.blocks (
  blocker_profile_id uuid references public.profiles(id) on delete cascade,
  blocked_profile_id uuid references public.profiles(id) on delete cascade,
  created_at         timestamptz not null default now(),
  primary key (blocker_profile_id, blocked_profile_id)
);

create table public.reports (
  id                  uuid primary key default gen_random_uuid(),
  reporter_user_id    uuid not null references public.accounts(id),
  reported_profile_id uuid not null references public.profiles(id) on delete cascade,
  event_id            uuid references public.events(id) on delete set null,
  reason              text not null,
  details             text,
  created_at          timestamptz not null default now()
);
```

### 3.3 Access rules (RLS + RPCs)

RLS is on for every table. A few `security definer` helpers (with `set search_path = ''`) keep the policies short
and avoid RLS recursion:

```sql
is_candidate_of(p)     → profiles.candidate_user_id = auth.uid()
is_guardian_of(p)      → active family_links row for (p, auth.uid())
can_act_for(p)         → is_candidate_of(p) or is_guardian_of(p)
can_decide_for(p)      → is_candidate_of(p)
                         or (is_guardian_of(p) and profiles.candidate_user_id is null)
is_connected_to(p)     → an ACCEPTED match between p and any profile the user can act for
is_attending(e)        → the user can act for some profile attending e
is_visible_at(e)       → …and that profile's attendee row has visible = true, until 30 days after the wedding
is_blocked_between(a, b)
```

| Table | Read | Write |
|---|---|---|
| `accounts` | own row | own row (once, at onboarding) |
| `profiles` | `can_act_for(id)`, or `status = 'active'` and not blocked | insert via `create_profile()` RPC (a guardian creator also gets a family link); update if `can_act_for(id)` |
| `family_links` | `can_act_for(profile_id)` | made by `create_profile()` / `redeem_invite()`; the candidate can revoke a guardian; a guardian can leave |
| `invites` | creator | `create_invite()` / `redeem_invite(code)` RPCs only |
| `partner_preferences`, `horoscopes`, `profile_interests` | same as profiles | `can_act_for(profile_id)` (horoscopes written by the Edge Function) |
| `interest_tags` | any signed-in user (approved tags, plus your own "Other" entries) | insert unapproved "Other" tags only; approving is an admin job |
| `profile_contacts` | `can_act_for(profile_id)` only; other families go through `contact_card()` (masked, or full when **`is_connected_to(profile_id)`**) | `can_act_for(profile_id)` |
| `profile_photos` (rows) | same as profiles | `can_act_for(profile_id)` |
| `birth_details` | **`can_act_for(profile_id)` only** | `can_act_for(profile_id)` |
| `events` | `is_attending(id)` | via `confirm_invitation()` RPC only |
| `invitation_scans` | `scanned_by = auth.uid()` | own |
| `event_attendees` | rows for profiles I act for; others only when **`is_visible_at(event_id)`**, that row is `visible`, and not blocked | `can_act_for(profile_id)` |
| `shortlists` | `can_act_for(for_profile_id)` | `can_act_for(for_profile_id)` |
| `hidden_profiles` | `user_id = auth.uid()` | `user_id = auth.uid()` |
| `recommendations` | `can_act_for(for_profile_id)`. Never the other side | insert only if `is_guardian_of(for_profile_id)` **and the candidate is on the app**; status updated by the candidate |
| `matches` | `can_act_for` either side | `send_interest(from, to, event_id?)` requires **`can_decide_for(from)`**, target active, not blocked; from an event, **both profiles must be visible attendees (within 30 days after the wedding) and the sender's profile must have a photo**.
`respond_to_interest()` requires **`can_decide_for(to)`** (no photo needed to accept). `withdraw_interest()` requires `can_decide_for(from)` |
| `chat_threads`, `messages` | thread participants (below) | messages: participant, `sender_user_id = auth.uid()` |
| `blocks` / `reports` | own | `can_act_for(blocker)` / any signed-in user |

**Thread participants**
- `families` (group): both candidates (if on the app) + every active guardian on both profiles. Created when the
  match is accepted.
- `couple` (one-to-one): only the two candidates. Created when the match is accepted **if both candidates are on
  the app**, or later, as soon as the second candidate joins (a trigger on profile claim). Guardians can't read it.

**Storage (private buckets, short-lived signed URLs)**
- `profile-photos/{profile_id}/thumb/…`: any signed-in user. It's ~32 px wide, so it carries no detail.
- `profile-photos/{profile_id}/full/…`: `can_act_for(pid)`, or `blur_photos = false`, or `is_connected_to(pid)`.
  A blur done only in the app would be cosmetic, because the real photo would still be downloaded. Here it can't
  be fetched at all until the interest is accepted.
- `invitations/{account_id}/…`: the scanner only. Deleted once the scan is confirmed or discarded.

**RPCs:** `create_profile`, `create_invite`, `redeem_invite`, `confirm_invitation(scan_id, fields)`,
`send_interest`, `respond_to_interest`, `withdraw_interest`,
`discover_profiles(for_profile_id, filters)` (applies two-way must-haves, returns the §1b score and reasons),
`event_attendees_for(event_id, for_profile_id)`. Each one keeps a multi-step rule in a single transaction.

**Edge Functions** (third-party keys stay server-side):
- `parse-invitation`: image/PDF → vision LLM → `{ event_type, title, host_names, venue, address, date, time,
  confidence }`. Handles English and Indian scripts. **Rejects anything that isn't a real, in-person wedding:**
  other kinds of events (v1), and online-only / livestream invitations with no physical venue.
- `geocode-venue`: Google Places → lat/lng + place_id.
- `generate-horoscope`: birth details → astrology API → `horoscopes`.

---

## 4. App structure

```
app/                                  # routes only (Expo Router)
  _layout.tsx                         # providers + the one auth/role/onboarding gate
  index.tsx                           # redirects to the right group
  (auth)/
    _layout.tsx
    welcome.tsx                       # value proposition, "Get started", "I have an invite code"
    sign-in.tsx                       # phone or email
    verify.tsx                        # 6-digit OTP
  (onboarding)/
    _layout.tsx
    basics.tsx                        # the bot: the essential questions in §1b; the first one sets the role
    join.tsx                          # redeem an invite code → linked to an existing profile, skip the rest
    birth.tsx                         # date / time / place of birth pickers
    horoscope.tsx                     # generated horoscope
    interests.tsx                     # one screen of chips: music directors, music, movies, hobbies (skippable)
    preferences.tsx                   # the 4 quick partner preferences
    photos.tsx                        # upload, reorder, blur toggle
    family.tsx                        # OPTIONAL: invite your parents / invite your son or daughter — "Skip for now"
    review.tsx                        # "how other families will see this" → publish
  (tabs)/
    _layout.tsx                       # "acting for" switcher for guardians with more than one profile
    discover/
      index.tsx                       # "At your upcoming weddings" strip + curated feed
      filters.tsx                     # modal
    events/
      index.tsx                       # upcoming / past events on a list + map, big "Scan invitation" button
    interests/
      index.tsx                       # Received · Sent · Accepted · Suggested by family
    chats/
      index.tsx                       # family group chats + one-to-one chats
    me/
      index.tsx                       # profile + "Complete your profile" meter, shortlist, family, privacy
  scan/
    index.tsx                         # camera / photo / PDF
    review.tsx                        # check & edit what we read, who from the family is going → confirm
  event/[id].tsx                      # details, map, directions, visibility toggle, families attending
  profile/[id].tsx                    # someone's biodata (blurred/unblurred by match state; "also attending X")
  interest/[profileId].tsx            # modal: optional intro message (carries ?eventId from an event)
  recommend/[profileId].tsx           # modal: guardian's private note → suggest to the bride/groom
  chat/[threadId].tsx
  family/invite.tsx                   # create / share / revoke invite codes, see linked family
  settings/privacy.tsx                # blur toggle, hide profile, blocked list
  edit/[section].tsx                  # basics · work · family · interests · preferences · contacts

components/                           # Button, Field, Chip, ProfileCard, BlurredPhoto, PhotoGrid, FilterSheet,
                                      # EventCard, EventMap, AttendeeCard, ChatBubble, RoleBadge,
                                      # ActingForSwitcher, InterestChips, MatchReasons, CompletenessMeter …
services/
  supabase.ts                         # client + encrypted session storage
  auth.ts · accounts.ts · profiles.ts · family.ts · photos.ts · horoscope.ts · discovery.ts
  shortlists.ts · recommendations.ts · invitations.ts · events.ts · matches.ts · chat.ts · safety.ts
  permissions.ts                      # §1 as pure functions (canDecideFor …), unit-tested
  matching.ts                         # §1b must-haves + score + reasons, pure, unit-tested (mock mode)
  matchingWeights.ts                  # the score weights in one place
  profileCompleteness.ts              # what's filled in → % and "add your family details" nudges
  interests.ts                        # catalogue lookup + profile picks
  eventDedupe.ts                      # builds dedupe_key, unit-tested
  mocks/                              # in-memory data + seed personas, same signatures as the real services
types/
  database.ts                         # generated: npx supabase@latest gen types typescript --local
  domain.ts                           # app-level interfaces (Account, Profile, FamilyLink, Event, Match …)
hooks/ · state/                       # useSession, useActingProfile
supabase/
  config.toml
  migrations/                         # 0001_core.sql, 0002_rls.sql, 0003_storage.sql, 0004_rpc.sql …
  functions/                          # parse-invitation, geocode-venue, generate-horoscope
  seed.sql                            # demo personas + a demo wedding for local dev
  tests/                              # SQL checks that RLS denies what it must
docs/PRODUCT_IDEA.md
```

---

## 5. Build order: 5 small, testable phases

Each phase ends with `npx tsc --noEmit` passing and its "Done when" walkthrough working in the app.
Phases 1–4 use mock data only. Phase 5 swaps in Supabase without changing the screens.

**Mock personas used in every walkthrough:**
- **Meena**, a bride who runs her own profile, with her **mother Lakshmi** linked as guardian.
- **Karthik**, a groom on the app himself, with no family linked.
- **Divya's father Ramesh**, who runs Divya's profile alone. **Divya** isn't on the app.

### Phase 1: Restructure + sign-in + role-aware onboarding (mock) — ✅ done 2026-11-29
Built and walked through in the app: a bride signing up herself (phone) and a father signing up for his
daughter (email), both reaching the tabs with horoscope, languages, work and interests saved. Demo accounts
(Meena, Lakshmi, Karthik, Ramesh) sign in straight to the app. Not yet: sessions survive an app reload only from
Phase 5 (mock data lives in memory).

- Move `src/app` → `app/`, `src/components` → `components/`, `src/services` → `services/`, `src/types.ts` →
  `types/`. Point the `@/*` alias at the root and delete `src/`.
- `types/domain.ts` matching §3. `services/mocks/` with the personas. OTP is always `123456`.
- `(auth)`: welcome, sign-in (phone/email toggle), verify.
- `(onboarding)`: the bot asks the 14 essential questions in §1b, and its first answer sets the role. The wording
  adapts ("your name" vs "your daughter's name"). The bot gains **multi-select chips** (for languages known) and
  the "Where do they work?" branch. Then birth details, horoscope, and the interests chip screen with a mock
  catalogue (music directors, music types, movie types, hobbies).
- Root gate: signed out → `(auth)`; onboarding unfinished → `(onboarding)`; otherwise → `(tabs)`.
- **Done when:** you can sign up as Meena (for herself) and as Ramesh (for his daughter); the bot speaks to each
  correctly, records languages, work and marital status, and both reach the tabs with a horoscope and their
  picked interests. Onboarding takes about 5 minutes or less.

### Phase 1b: Matches-first home + Kalyana Virunthu (mock) — ✅ done 2026-12-04
From the founder's first test: after onboarding, people should land on matches like any standard matrimony app,
not on weddings/scan. The wedding twist comes second, clearly highlighted.
- New first tab **Matches** (`app/(tabs)/matches.tsx`): a feed sorted by horoscope match, with the filters always
  visible up front: age, community, location, star/rasi and horoscope match (porutham).
- **Kalyana Virunthu** (the founder's name for "At your upcoming weddings"): a highlighted section after the first
  few matches, showing matches who will be at the same weddings as you in the next ~6 months. Only weddings where
  you turned visibility on count; with no weddings yet it invites you to scan an invitation.
- `profile/[id]` read-only view of a match (photo locked, no contacts). Sending interests is still Phase 3.
- Mock data: `services/discovery.ts` + `services/mocks/matches.ts` (13 profiles plus the seed personas, and a
  few upcoming weddings for Meena, Karthik and Divya). Phase 3 replaces the filtering/scoring with
  `services/matching.ts`; Phase 5 with the `discover_profiles` RPC.

### Phase 1c: One Weddings tab, Shortlist, interests, Edit details (mock) — ✅ done 2026-12-04
From the founder's second test:
- Tabs are now **Matches · Shortlist · Weddings · Common room · Profile**. "My weddings" and "Scan invite" were the
  same thing, so they're one **Weddings** tab; scanning opens from there (`app/scan.tsx`, outside the tabs).
- **Shortlist** (shared by everyone on the profile) and **Send interest** on every match card and profile.
  Sending follows `can_decide_for` in `services/permissions.ts`: a guardian whose candidate is on the app
  shortlists instead. The Shortlist tab lists "Interest sent" and "Shortlisted". Accept/decline stays Phase 3.
- **Sending an interest is never one tap** (`app/interest/[profileId].tsx`): the sender picks why they're
  interested (a short list in `services/matches.ts`, plus an optional line, shown to the other family) and ticks
  that they've read the profile, under a warning of the **weekly limit: 20 interests per profile per 7 days**.
  `sendInterest` enforces both; Phase 5's `send_interest` RPC must enforce them on the server too.
- **Edit details** on the Profile tab (`app/edit-profile.tsx`): change anything from the onboarding chat except
  gender and birth details. Open to the candidate and linked guardians (§1 table).
- **Common room** placeholder tab: the closed, temporary group chat between the two families after an interest
  is accepted, separate from the bride–groom one-to-one chat. Built in Phase 3.

### Phase 1d: Invite family or a well-wisher by phone/email (mock) — ✅ done 2026-12-04
Founder's request, ahead of Phase 2's invite codes:
- Profile tab → **Invite family or a well-wisher** (`app/family/invite.tsx`): enter their mobile number or email;
  pending invites can be cancelled. Anyone on the profile can invite.
- When that person signs in with the same number/email, they skip the bride/groom onboarding and see a short
  **Join** screen (`app/(onboarding)/join.tsx`): their name, who they are to the bride/groom (father, mother,
  brother, sister, grandparent, uncle/aunt, cousin, friend/well-wisher) and **a few lines about the bride/groom**.
  They join as `family_guardian` on that profile.
- Those lines show on the bride/groom's profile as **"What the family says"**, to other families too.
- Mock: no SMS/email is sent. Phase 5: an Edge Function sends the invite (SMS needs the provider/DLT set-up) and
  an `accept_family_invite` RPC creates the account and link. New columns on `family_links`:
  `relationship_label`, `about`; new table `family_invites`.
- Decided 2026-12-06: a friend/well-wisher can view and recommend (shortlist) only; see §1.

### Phase 2: Complete biodata + photos + optional family linking (mock)
- `preferences` (the 4 quick ones), `photos`, `review` with zod validation.
- "Complete your profile" meter on Me, and `edit/[section]` for the optional sections in §1b (family, career
  extras, about, more interests, fuller preferences with must-have toggles, contacts).
- Photos: pick → resize (full ~1280px) + ~32px thumbnail → mock upload; reorder, delete, blur toggle.
- `family.tsx` and `family/invite.tsx`: create a code, share it via the system share sheet, copy it; `join.tsx`
  redeems it. **"Skip for now" is always available.**
- "Acting for" switcher for a guardian running two profiles.
- **Done when:** Meena invites Lakshmi and Lakshmi joins with the code; Ramesh publishes Divya's profile without
  Divya ever joining; Karthik skips family entirely and publishes without a photo; every preview shows
  hidden vs clear photos (or a placeholder when there's none) correctly.

**Progress (2026-12-07, mock, not yet committed):**
- ✅ **Invites tab** (Received / Sent, with Accept / Not now) replaces the Common room tab. Sent shows "Not now"
  when the other family declines (founder, 2026-12-07).
- ✅ **Photos** (`app/photos.tsx`, `services/photos.ts`): camera or gallery, 4:5 crop, up to 6, reorder, main photo,
  delete with a confirm; ~1280 px + 320 px thumbnail; mock upload. **Who can see photos:** "After an invite is
  accepted" (default) or "Everyone". Before acceptance other families see the **initial and "Photo after
  acceptance", not a blurred photo** (founder, 2026-12-07). Phase 5 still keeps full photos behind RLS/storage
  rules; the tiny thumbnail is no longer needed as a blurred copy.
- ✅ **Complete your profile** meter on the Profile tab (`services/completeness.ts`): essentials 40 (by how many are
  filled), photos 15, about 15, family details 10, career extras 10, partner preferences 10; shows the next one or
  two to add, hidden at 100%. Optional sections in `app/edit/[section].tsx`: **About** (300 characters), **Family
  details** (parents' occupation, nuclear/joint, traditional/moderate/liberal, native place), **Partner
  preferences** (age range, height range, minimum education, marital status, locations, diet, each with a
  **must-have** switch). Must-haves apply both ways in Matches (`meetsMustHaves` in `services/discovery.ts`); a
  value that isn't known never rules someone out. Career extras = company, work city and education level in Edit
  details (company type is the existing "Works in": government / private / business / self-employed).
- ✅ **Preview as others see you** (`profile/[id]?preview=1`): photos per the setting, no income or contacts, no
  porutham or invite buttons, with a banner.
- ⏸ **Invite with a code: later** (founder, 2026-12-07: "keep it for later or future"). Built and kept behind
  `FEATURES.familyInviteCode = false` in `constants/features.ts`: 6 characters without look-alikes, works once,
  7 days, Share (English + Tamil) and Copy, redeemed in `join.tsx`. While it's off, Invite family offers only
  Mobile / Email and the sign-up chat has no "Got an invite code from family?" bar. Switch the flag on to bring it back.
- ✅ **Acting for** switcher on every tab header, shown only to someone running two or more profiles (seed: Ramesh
  runs Divya and her brother Arvind). Profiles run by the same family never see each other in Matches.
- ✅ **Add another son or daughter** (founder, 2026-12-07): one quiet row in Settings → Account, only for a parent
  (a family_guardian linked as father or mother, `canAddChildProfile`). The short sign-up chat (son or daughter,
  name), then birth details, then the app switches to the new profile and "Acting for ▾" appears. No banner or
  promotion anywhere else. Phase 5: an RPC that checks the same rule.

- ✅ **Suggest to {name}** (founder, 2026-12-07): when the bride/groom is on the app, parents (and well-wishers) see
  "Suggest to Meena" in place of "Kadhaipoma?" with the line "Only Meena sends invites"; it adds the match to
  Favourites with "Suggested by Amma/Appa" (`suggestTarget`, `suggestMatch`). When the bride/groom has no account,
  the parents keep the full "Kadhaipoma?" button and Accept / Not now.
- ✅ **The bride/groom joins later** (founder, 2026-12-07): Invite family has "{name} (the bride/groom)" while the
  profile has no account of its own; signing in with that number/email opens "Open my profile" (`claimOwnProfile`),
  which makes them the profile's candidate. They then send and answer invites; the parents switch to "Suggest";
  invites the parents sent stay valid, waiting ones are theirs to answer, and conversations so far stay visible to
  both. "Profile run by the family" shows only while the bride/groom has no account. Phase 5: `claim_profile` RPC.

- ✅ **Contact details** (founder, 2026-12-07): optional section `edit/contact`, 5 points on the meter. Since the
  second change that day it is **a parent's number only**: father, mother or guardian, their name and mobile (no
  email, never the bride/groom's own). Kept apart from profiles (`services/contacts.ts`). On the other family's
  profile it shows the relation, name and work, whichever are known (work from the form's optional "Their work",
  else the father's/mother's occupation), e.g. "Father · Murugan Subramaniam · Retired teacher", then
  "+91 ***** ***21 · Shown when your invite is accepted"; once an
  invite between the two is accepted (either direction, `canSeeContact`) the full number with tap to call. The
  service masks it (`getContactCard`), so the full number never reaches a screen that may not show it. Never in
  MatchProfile, the feed, events or the preview. Phase 5: `profile_contacts` + `contact_card()` RPC.
  Meter weights now: essentials 40, photos 15, about 15, family 10, career 5, partner 10, contact 5.
- ✅ **Big photo match card** (founder, 2026-12-07, back from the compact card): the photo the full card width,
  square, cropped to fill; all four corners carry something: "Newly joined" (last 14 days), the heart, the
  porutham and "View horoscope" (both sides follow astrology; opens the profile at its horoscope part); a 200px band with the initial and "Photo after
  acceptance" when the photo isn't visible. Below: name, one facts line, porutham and two reasons, then
  "Don't show" + "Kadhaipoma?" (or "Reply" / "Talk" / "Invite sent" / "Suggest" for a parent whose child is on
  the app, with "Only {name} sends invites" under it).
- ✅ **"Don't show"** (founder, 2026-12-07; `services/hidden.ts`): hide-only and per person. Anyone on a profile
  (parent, bride/groom, well-wisher) hides a match from their own Matches, Favourites and Kalyana Virunthu, with
  "Hidden · Undo" and Settings → Hidden profiles ("Show again"). Invites are never touched: a hidden profile's
  invite still arrives and is answered as usual. Not offered on accepted families. A parent whose child is on the
  app sees "Don't show" + "Suggest". Phase 5: `hidden_profiles` keyed by user.
- ✅ **Mild photo placeholders** (founder, 2026-12-07): every stand-in (cards, profile header, invites, bell,
  switcher, Kalyana Virunthu tiles) is a pale warm tint with a soft wine initial and a grey lock / "Photo after
  acceptance". Kalyana Virunthu alone stays dark, now deep wine into near-black with ivory and gold.

**🔔 Before closing Phase 2, review these with the founder** (from the pre-Phase 2 review, 2026-12-06; Claude
raises this list when Phase 2's walkthrough is done, before starting Phase 3):
- [x] **Verified badge.** Decided 2026-12-07: the tick is in the app (mock) and Aadhaar verification of the bride/groom
  comes once the app is final. See "Verified tick" under Phase 3 and "Identity verification" under Phase 5.
- [x] **Report and block on every profile and chat, plus safety tips.** Decided 2026-12-07: stays in Phase 3.
- [x] **Photo privacy choices.** Decided 2026-12-07: "After an invite is accepted" (default) or "Everyone"; before
  acceptance others see the initial, not a blurred photo.
- [x] **Privacy basics before real families join.** Decided 2026-12-07: the consent screen, privacy policy text and a
  grievance contact move into **Phase 5**, before any real family joins (India's DPDP Rules 2025; the app stores also
  require in-app deletion). "Delete account" is already in Settings (mock); Phase 5 makes it real.

### Phase 3: The matrimony base: discover, recommend, interests, chats (mock)
- Discover feed with filters (age, height, marital status, city, religion, community, mother tongue, languages
  known, education, profession, diet), `profile/[id]`, shared shortlist.
- `services/matching.ts`: two-way must-haves, then the compatibility score. Cards show the reasons as chips
  ("Both love Ilaiyaraaja", "Both speak Tamil & English", "8/10 porutham"), and the feed is sorted by score.
  Jest tests cover the must-have filter in both directions and the score with fixed example profiles.
- Lakshmi **recommends** Karthik to Meena with a note → it shows in Meena's "Suggested by family".
- Send interest / accept / decline, following `can_decide_for`. **In the UI an interest is an "invite"** and the
  button is **"Kadhaipoma?"** ("கதைப்போமா?", "shall we talk?"), with the line "Invite their family to talk"
  (founder, 2026-12-06). Code and tables keep the names `interest`, `sendInterest`, `sent_interests`.
- **Mocked now (2026-12-06):**
  - **Bell** at the top right of every tab (`components/Bell.tsx`, gold dot when unread) → `app/notifications.tsx`:
    "{name} and family would like to talk" and "… accepted your invite". Declines are never shown.
    `services/notifications.ts` works them out from the invites, with read state per account.
  - **Invites** screen (`app/invites.tsx`): Received (Accept / Not now on each), Talking (accepted), Sent. Reached
    from a slim banner at the top of Matches ("3 families would like to talk") and from the bell. Not a tab: the
    bar already has five.
  - **Conversation per accepted profile:** shown at the bottom of that family's profile and opened from there
    (`app/conversation/[id].tsx`, `services/conversations.ts`, `canChat` in `services/permissions.ts`). There is no
    chat inbox or chat tab, so it can't be used like a messenger with many families at once. Text only. Each
    message shows who wrote it ("Sekar (Father)"). Candidates and family can write; friends/well-wishers can't.
  - Demo: Karthik has two families waiting for his answer (Kavya, Anitha) and an accepted invite with Lavanya,
    with a few messages.
- **Phase 5 for the above:** `notifications` table written by the invite RPCs (RLS: own rows only) and push
  notifications; `respond_to_interest` RPC (same `can_decide_for` rule); `conversation_messages` table keyed by the
  accepted interest, with RLS so only members of the two accepted profiles (not friends/well-wishers) can read or
  write, and only while the invite stays accepted.
- **Open question for the founder:** the Common room tab is still a "coming soon" placeholder for the family
  group chat, which now lives inside each accepted profile. Turn that tab into Invites, or keep it?
- On acceptance: full photos and contacts unlock; a **family group chat** opens; a **one-to-one chat** opens when
  both candidates are on the app.
- Block and report.
- `services/permissions.ts` + Jest tests for every row of §1, in all three setups (candidate alone, guardian
  alone, both).
- **Done when:**
  - Meena sends interest to Karthik → Karthik accepts → Meena, Lakshmi and Karthik share the family chat, and
    only Meena and Karthik have the one-to-one chat. Lakshmi can't accept or decline anything for Meena.
  - Ramesh sends interest to Karthik on Divya's behalf → Karthik accepts → only the family chat exists.
  - Karthik's card on Meena's feed shows what they have in common; a profile that fails either side's
    must-haves (e.g. marital status) never appears.
  - The permission and matching tests pass.

- **Settings (mock, 2026-12-07):** a Settings page (gear at the top right of the Profile tab,
  `app/settings/`), four short groups:
  - *Matching:* **We follow astrology** (`profiles.usesAstrology`, the family's belief in astrology) and **Caste no bar** (the saved
    `partnerCaste` = `any`; switching it off brings back `previousPartnerCaste`, or "same caste").
  - *Account:* Language, and one notifications switch, "Invites and replies".
  - *Payments:* My purchases (saved reports) and Payment methods (text only, no card form).
  - *Help:* Help & support, Privacy policy, Terms, Sign out, Delete account.
  - Friends/well-wishers see only Language, Notifications, Help and Sign out.
  - Wording (founder, 2026-12-07): it's about belief, not hiding. Others see "Horoscope not a priority" on the card and
    "This family doesn’t follow astrology for matching." on the profile.
  - Sign-up asks "Does your family follow astrology (jathagam) for matching?" before birth details. "No, we don’t" asks
    only the date of birth (for age) and goes to matches.
  - The Matches caste filter starts from the saved preference but only narrows the view. The filter panel shows
    "Your saved choice: … · change in Settings".
  - Skipped: a separate "Family members" row (the family list is already on the Profile tab).
  - TODO for the founder: support WhatsApp and email (`services/settings.ts`), privacy policy and terms text.
- **Phase 5 for Settings:**
  - `profiles.uses_astrology boolean not null default true` and `profiles.previous_partner_caste jsonb`.
  - The feed RPC skips porutham for either side that has it off.
  - RLS and queries must never return birth details, the horoscope summary (rasi/star), charts or reports of a
    profile whose `uses_astrology` is false, to anyone outside that profile.
  - The report Edge Functions refuse such profiles.
  - Notifications switch → `account_settings` and the push token table.
  - Payments: the payment gateway's own checkout (UPI or card); keep the amount and gateway reference with each
    purchase for My purchases. Nothing stored on the phone.
  - Delete account: an Edge Function deletes the auth user and its rows. A profile someone else still runs stays.

- **Verified tick (mock, 2026-12-07):** a small filled blue tick right after the bride/groom's name
  (`components/VerifiedBadge.tsx`), on match cards, profile pages, Invites, the bell, Favourites and wedding attendee
  lists. No label and no box; nothing at all when not verified. Tapping it says "Identity verified".
  - Data: `Profile.verifiedAt` (the bride/groom's profile only, never family members or well-wishers); other
    families only get `MatchProfile.verified` (yes/no).
  - Settings → Account: "Get verified · Coming soon", or "Verified" with the tick.
  - Demo: Meena, Priyanka, Kavya and Vignesh are verified; Karthik isn't.

- **"Still looking?" quarterly check (mock, 2026-12-07):** so families who married or stopped looking don't stay
  in other families' feeds (`services/statusCheck.ts`).
  - `profiles.status` gains `married`. Paused and married profiles are left out of Matches, event attendee lists
    and other families' Favourites. Where they were already saved or invited, the row says "No longer available".
  - **Due** when nobody on the profile (bride/groom or family; well-wishers don't count) has opened the app for
    60+ days, and the last check was 90+ days ago. `lastActiveAt` is set on sign-in and app open.
  - **Asked** with a card at the top of Matches and a bell notification: "Are you still looking for a groom (for
    Divya)?" → *Still looking* (records `lastCheckAt`) · *Got married 🎉* (status married, a congratulations screen,
    optional "Was it through Kadhaipoma?") · *Pause for now* (status paused). Only the candidate and family see it.
  - **No answer within 30 days:** the profile pauses itself (`pausedBy: 'no_answer'`). It becomes active again when
    they open the app and tap *Still looking* (or switch Pause off in Settings).
  - Settings → Matching: **Pause my profile** switch; when married, "Marked as married · Undo".
  - Demo: Divya is due (Ramesh last active 70 days ago), so signing in as Ramesh shows the question. A dev-only
    Settings row runs the check on demand.

### Phase 4: ⭐ Wedding invitations & events (mock)
Builds on the v0 scan flow. **Weddings only** in v1: anyone's wedding (family, friend, colleague, neighbour…),
real and in person.
- `scan/`: camera, photo library, or **PDF** (printed card or digital invite). The mock parser returns a few
  sample wedding invitations, plus one non-wedding and one online-only invite to test the "weddings only, in
  person" message. A guardian picks which profile the wedding is for.
- `scan/review`: edit the couple, venue, date and time; say whether the bride/groom is going and who from the
  family is going; answer **"How do you know the couple?"** (bride's family · groom's family · friend · colleague
  · neighbour · family friend · other) → confirm. Shows the parser's confidence.
- De-duplication: `eventDedupe.ts` normalises host names + date + venue area, so two families who scan the same
  invitation land in **one** event. Unit-tested with spelling and spacing differences.
- `events/`: upcoming and past events on a list and map; directions via Google Maps.
- `event/[id]`: the visibility toggle (off by default), then the families attending ("Divya isn't coming —
  her father Ramesh is", "Karthik with his parents"), with horoscope match and shared-circle hints.
- Interest sent from an event carries the event ("You're both going to Priya & Arjun's wedding on Sat 5 Dec").
  If the sender's profile has no photo yet, the inline "Add a photo so they can recognise you" step comes
  first. Accepting needs no photo.
- **Missed the wedding? The interest still counts.** Busy families often miss a request before the day. So:
  - the attendee list stays open, and event interests can still be sent, until **30 days after the wedding**;
  - a pending event interest doesn't lapse when the wedding passes. The card says "Karthik's family hoped to
    meet you at Priya & Arjun's wedding — you both know the couple". (Like every interest, it lapses only after
    90 days with no answer.)
- **Automatic conversation starter.** When an event interest is accepted, the family group chat (and the
  one-to-one chat, if there is one) opens with: "You were both invited to Priya & Arjun's wedding. **How are you
  connected to the bride or groom?**" Answers already given at scan time are shown ("Karthik: groom's
  colleague"). Before the wedding it adds a "meet at the wedding" nudge.
- Discover shows an "At your upcoming weddings" strip.
- **Done when:** Lakshmi scans an invitation for Meena and Karthik scans the same one (read slightly
  differently) → one event → both turn visibility on → each side sees the other → Meena sends interest with
  the event context → Karthik accepts. Turning visibility off hides Meena right away. The dedupe tests pass.
  With no photo on Meena's profile, sending is paused for the "add a photo" step and goes through once one is
  added. Karthik can accept without a photo.
  Also: Karthik opens the app only after the wedding (mock clock moved forward) and still sees Meena's interest
  with "hoped to meet you at the wedding"; after he accepts, both chats open with the "How are you connected to
  the bride or groom?" starter. A non-wedding or online-only invite is refused with a friendly message.

### Phase 5: Wire up Supabase
- **Privacy basics, before any real family joins** (moved here 2026-12-07): consent screen at sign-up, privacy
  policy text, a grievance contact, and a real "Delete my account" (DPDP Rules 2025, app store rules).
- `npx supabase@latest init`, migrations (schema, RLS, storage policies, RPCs, triggers for chat threads),
  `seed.sql` with the same personas, a demo wedding and the interest catalogue, then `gen types` into
  `types/database.ts`.
- `discover_profiles` computes the score in SQL. The matching test cases from Phase 3 run against it too, so the
  server and the mock give the same answers.
- Edge Functions: `parse-invitation` (real vision LLM), `geocode-venue`, `generate-horoscope`.
- `services/supabase.ts` with encrypted session storage. Auth: **email OTP during development** (free, no setup).
- **SMS login (phone OTP), two prompts at the right moments:**
  - **🔔 At the start of Phase 5**, Claude reminds you to pick an SMS provider (e.g. MSG91, Twilio) and start its
    paperwork. In India, sending login SMS usually needs DLT registration of the sender ID and message template,
    which can take a while, so it should run in the background while Phase 5 is built.
  - **🔔 At the end of Phase 5, before any real families are invited to test**, Claude prompts to switch phone OTP
    on in Supabase and make it the default sign-in, with email kept as a fallback. Real users shouldn't start on
    email-only login.
- Swap each service from mock to Supabase one at a time behind the same signatures; add React Query; live chat
  with Supabase Realtime on `messages`.
- `supabase/tests/`: SQL checks that run as a given user and prove the denials:
  - a guardian can't decide when the candidate is on the app;
  - a guardian can't read the one-to-one chat;
  - the other side can't read a recommendation note;
  - a stranger can't read full photos, contacts, birth details or messages;
  - an event interest can't be sent by a profile without a photo;
  - a non-attendee can't see an event or its attendees.
- **Identity verification (once the app is final, founder 2026-12-07):**
  - Only the **bride/groom themselves** verify, never parents or friends, even when a parent runs the profile.
  - Aadhaar through a **licensed third-party KYC provider** (offline e-KYC / DigiLocker style), started from
    Settings → Get verified, behind a clear **consent screen** (what is checked, why, what is kept). DPDP Act:
    explicit consent, purpose limited to verifying identity on Kadhaipoma, withdrawable.
  - **Store only the result:** `verified_at`, the provider's reference, maybe the last 4 digits. Never the full
    Aadhaar number, the document or the photo.
  - The name and date of birth from KYC must match the profile. If the name or date of birth changes later, the
    tick goes away until they verify again.
  - `verified_at` is a **server-only column**: set by the provider's callback (an Edge Function with the provider
    key), never by the app. RLS refuses any client update to it.
- **"Still looking?" check in production:**
  - Columns `last_active_at`, `check_asked_at`, `last_check_at`, `check_answer`, `paused_by`, `married_through_us`
    on `profiles`; `last_active_at` updated by the app on sign-in and open (an RPC, by any linked candidate or
    family guardian).
  - A **pg_cron job or scheduled Edge Function** runs the check (daily is fine: the 60/90/30-day rules decide who is
    asked, so each profile is asked at most once a quarter), asks due profiles and pauses unanswered ones.
  - **Push notification** to the candidate and family members of each asked profile.
  - **Email** through a transactional provider (e.g. Postmark, Resend, SES), with the three answers as signed
    one-tap links (short-lived token per profile and answer, verified by an Edge Function) and an unsubscribe link.
  - **RLS:** only the profile's own candidate and family (not well-wishers) can change `status` and the check
    columns. The feed RPC, attendee lists and shortlist reads return only `active` profiles.
- **Done when:** the Phase 3 and Phase 4 walkthroughs work with real accounts on two or three devices or
  simulators, using a real photographed invitation, every RLS check passes, and phone OTP sign-in works with a
  real SMS (or the switch-over prompt above has been raised, if the provider isn't approved yet).

---

## 6. After Phase 5

- **More event types, based on launch feedback.** Families can tell us which other functions matter for finding a
  match safely (for example a baby shower, engagement or reception). Each one is a one-line enum change plus
  parser and wording updates; the matching, privacy and chat logic stays the same.
- Push notifications (recommendation, interest received/accepted, new message, "a family you might like is going
  to a wedding you're attending").
- Daily curated feed (scheduled scoring against both sides' preferences).
- **Share-to-app:** send a digital wedding invitation straight into Kadhaipoma from the share sheet (needs a
  share extension and a development build).
- Optional location check-in on the event day, to confirm real attendance.
- In-app account deletion and moderation tools (needed before App Store / Play Store release).

---

## 7. Decisions

**Confirmed (2026-11-29):**
- ✅ **Decision rule:** when the bride/groom is on the app, only they send and accept interests, and parents
  recommend. When they're not on the app, the parents decide.
- ✅ **Chat privacy:** the family group chat is visible to everyone on both sides. The bride–groom one-to-one chat
  is private to the two of them; parents can never read it.
- ✅ **Profile data:** onboarding asks only the essentials for a good match (§1b), including work, languages and
  high-level interests (music directors, movie types, hobbies). Everything else is optional and added later.
- ✅ **Interest picks:** up to 5 per category.
- ✅ **No sensitive habit questions:** smoking, drinking and anything else people wouldn't answer honestly in front
  of their parents is not asked at all (§1b).
- ✅ **Photos are optional** for publishing a profile. A photo is required only to **send** an interest from an
  event, so the other family can recognise you at the venue. Accepting doesn't need one.
- ✅ **Weddings only for launch:** anyone's wedding (family, friend, colleague…). Other functions (e.g. baby shower)
  are added after launch based on feedback (§6).
- ✅ **Real, in-person weddings only.** Printed and digital invitations are both fine, as long as there's a real
  venue. Online-only / livestream events are refused.
- ✅ **Longer window:** attendee lists and event interests stay open until 30 days after the wedding, so a family
  who missed the request still sees that the other side tried to meet them. Accepted event matches open with
  "How are you connected to the bride or groom?"
- ✅ **Login:** email OTP during development; Claude prompts at the start of Phase 5 to begin SMS-provider setup,
  and at the end of Phase 5 to switch phone OTP on before real families test.

**Confirmed (2026-12-04, from the founder's first tests):**
- ✅ **Matches first:** after onboarding people land on a standard matches feed with filters up front (age,
  community, location, star/rasi, horoscope match). The wedding twist comes second, as **Kalyana Virunthu**.
- ✅ **Tabs (founder, 2026-12-07):** Matches · Favourites · Weddings · Invites · Profile. Scanning lives inside
  Weddings. The **Common room tab is replaced** by the per-profile conversation: once an invite is accepted, the
  families talk inside each other's profile (`app/conversation/[id].tsx`), one family at a time.
- ✅ **Invites tab:** everything received and sent, under a Received / Sent switch (count of unanswered received
  invites on the tab and the switch). Each row: the family, reason and words, date, and a quiet status — Waiting ·
  Accepted (opens the profile with the conversation) · Not now. Order: waiting, accepted, not now. Accept / Not now
  stay on waiting received invites. The bell still never announces a decline.
- ✅ **Shortlist** is one tap and shared by everyone on the profile.
- ✅ **Sending an interest is never one tap:** pick why you're interested (shown to the other family), and confirm
  under a warning of the **limit of 20 interests per profile per week**. Enforced in the service, and later the RPC.
- ✅ **A line in their own words is required** with every interest (25–200 characters), so real thoughts come
  through, not just a chip (founder, 2026-12-05). Enforced in the service, and later the RPC.
- 🔜 **Next phase: a short voice note** (about 30 seconds) as an alternative to typing the own-words line. Needs
  `expo-audio` (a development build), storage in a private Supabase bucket readable only by the two sides, and
  a report option. Not built yet.
- ✅ **Family invites by phone or email.** Invited people answer only name, relationship and a short paragraph
  about the bride/groom, shown as "What the family says".

**Open questions (asked 2026-12-04, not answered yet):**
- ❓ **Who can edit the profile?** Today the bride/groom and every linked family member can (per §1). The founder
  first asked for "an edit option for the bride or groom": should it be the bride/groom only when they're on the app?
- ❓ **Well-wishers' rights:** a friend/well-wisher joins with the same rights as family (edit, shortlist). Should
  they only view the profile and write their lines?
