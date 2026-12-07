-- Kadhaipoma core schema (Phase 5, pre-alpha).
-- Mirrors types/domain.ts. Profiles are read only through RPCs (20261207000003_rpc.sql), so other families
-- never receive private columns (partner preferences, exact date of birth, verification details, status checks).

create extension if not exists pgcrypto with schema extensions;

-- ───────────── People & profiles ─────────────

create table public.accounts (
  id               uuid primary key references auth.users(id) on delete cascade,
  role             text not null check (role in ('candidate', 'family_guardian')),
  full_name        text not null check (char_length(full_name) between 1 and 80),
  onboarding_step  text not null default 'birth' check (onboarding_step in ('basics', 'birth', 'horoscope', 'done')),
  notify_invites   boolean not null default true,
  created_at       timestamptz not null default now()
);

create table public.profiles (
  id                      uuid primary key default gen_random_uuid(),
  candidate_user_id       uuid unique references public.accounts(id) on delete set null,
  created_by              uuid references public.accounts(id) on delete set null,
  status                  text not null default 'draft' check (status in ('draft', 'active', 'paused', 'married', 'hidden')),
  full_name               text not null check (char_length(full_name) between 2 and 80),
  gender                  text not null check (gender in ('female', 'male')),
  marital_status          text check (marital_status in ('never_married', 'divorced', 'widowed', 'awaiting_divorce')),
  date_of_birth           date,
  height_cm               smallint check (height_cm between 120 and 230),
  city                    text,
  religion                text,
  community               text,
  sub_caste               text,
  mother_tongue           text,
  languages_known         text[] not null default '{}',
  diet                    text check (diet in ('vegetarian', 'eggetarian', 'non_vegetarian', 'vegan')),
  partner_religion        text check (partner_religion in ('same', 'any')),
  partner_caste           text check (partner_caste in ('same', 'any', 'chosen')),
  partner_castes          text[] not null default '{}',
  previous_partner_caste  jsonb,
  education_level         text,
  education               text,
  profession              text,
  employment_type         text check (employment_type in ('private', 'government', 'business', 'self_employed', 'not_working')),
  employer                text,
  work_city               text,
  siblings                jsonb,
  uses_astrology          boolean not null default true,
  about                   text check (char_length(about) <= 300),
  family_details          jsonb,
  partner_prefs           jsonb,
  photo_visibility        text not null default 'accepted' check (photo_visibility in ('everyone', 'accepted')),
  blur_photos             boolean not null default true,
  has_contact             boolean not null default false,   -- kept by a trigger on profile_contacts
  -- set only by the server (KYC callback), never by the app
  verified_at             timestamptz,
  -- "still looking?" check
  last_active_at          timestamptz,
  check_asked_at          timestamptz,
  last_check_at           timestamptz,
  check_answer            text check (check_answer in ('still_looking', 'married', 'paused')),
  paused_by               text check (paused_by in ('family', 'no_answer')),
  married_through_us      boolean,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now(),
  check (status = 'draft' or date_of_birth is not null)
);
create index profiles_feed on public.profiles (status, gender);

-- Income is private: only the profile's own family reads it (Phase 3 opens it to an accepted family).
create table public.profile_private (
  profile_id  uuid primary key references public.profiles(id) on delete cascade,
  income      jsonb
);

create table public.family_links (
  id                  uuid primary key default gen_random_uuid(),
  profile_id          uuid not null references public.profiles(id) on delete cascade,
  guardian_user_id    uuid not null references public.accounts(id) on delete cascade,
  relationship        text not null check (relationship in ('father', 'mother', 'sibling', 'relative', 'other')),
  relationship_label  text,
  about               text check (char_length(about) <= 600),
  status              text not null default 'active' check (status in ('active', 'revoked')),
  created_at          timestamptz not null default now(),
  unique (profile_id, guardian_user_id)
);
create index family_links_guardian on public.family_links (guardian_user_id) where status = 'active';

create table public.family_invites (
  id          uuid primary key default gen_random_uuid(),
  profile_id  uuid not null references public.profiles(id) on delete cascade,
  invited_by  uuid references public.accounts(id) on delete set null,
  invited_as  text not null check (invited_as in ('candidate', 'father', 'mother', 'sibling', 'relative', 'friend')),
  method      text not null check (method in ('phone', 'email', 'code')),
  identifier  text not null default '',
  code        text unique,
  expires_at  timestamptz,
  status      text not null default 'pending' check (status in ('pending', 'joined', 'cancelled')),
  created_at  timestamptz not null default now()
);
create index family_invites_identifier on public.family_invites (identifier) where status = 'pending';

create table public.birth_details (
  profile_id       uuid primary key references public.profiles(id) on delete cascade,
  birth_date       date not null,
  birth_time       text not null check (birth_time ~ '^\d{2}:\d{2}$'),
  birth_place      text not null,
  birth_latitude   double precision not null,
  birth_longitude  double precision not null,
  birth_timezone   text not null
);

create table public.horoscopes (
  profile_id        uuid primary key references public.profiles(id) on delete cascade,
  rasi              text not null,
  nakshatra         text not null,
  pada              smallint not null check (pada between 1 and 4),
  lagna             text not null,
  doshas            jsonb not null default '[]',
  source            text not null check (source in ('mock', 'api', 'engine')),
  porutham_key      jsonb,
  birth_chart_path  text,
  chart             jsonb,
  generated_at      timestamptz not null default now()
);

-- ───────────── Interests (hobbies) ─────────────

create table public.interest_tags (
  id          int generated always as identity primary key,
  category    text not null check (category in ('music_director', 'music_type', 'movie_type', 'hobby',
                                                 'sport_fitness', 'food', 'travel')),
  label       text not null check (char_length(label) between 1 and 60),
  languages   text[] not null default '{}',
  approved    boolean not null default true,
  created_by  uuid references public.accounts(id) on delete set null
);
create unique index interest_tags_label on public.interest_tags (category, lower(label));

create table public.profile_interests (
  profile_id  uuid references public.profiles(id) on delete cascade,
  tag_id      int references public.interest_tags(id) on delete cascade,
  primary key (profile_id, tag_id)
);

-- ───────────── Favourites, hidden, invites between families ─────────────

create table public.shortlists (
  for_profile_id          uuid references public.profiles(id) on delete cascade,
  shortlisted_profile_id  uuid references public.profiles(id) on delete cascade,
  added_by                uuid references public.accounts(id) on delete set null,
  suggested_by            uuid references public.accounts(id) on delete set null,
  created_at              timestamptz not null default now(),
  primary key (for_profile_id, shortlisted_profile_id)
);

create table public.hidden_profiles (
  user_id     uuid references public.accounts(id) on delete cascade,
  hidden_id   uuid references public.profiles(id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (user_id, hidden_id)
);

-- "Interests" in the code = invites between two families ("would like to talk").
create table public.interests (
  id              uuid primary key default gen_random_uuid(),
  from_profile_id uuid not null references public.profiles(id) on delete cascade,
  to_profile_id   uuid not null references public.profiles(id) on delete cascade,
  sent_by         uuid references public.accounts(id) on delete set null,
  status          text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  reason          text not null,
  note            text check (char_length(note) between 25 and 200),
  responded_by    uuid references public.accounts(id) on delete set null,
  created_at      timestamptz not null default now(),
  responded_at    timestamptz,
  check (from_profile_id <> to_profile_id),
  unique (from_profile_id, to_profile_id)
);
create index interests_to on public.interests (to_profile_id);

create table public.profile_contacts (
  profile_id   uuid primary key references public.profiles(id) on delete cascade,
  person_name  text not null check (char_length(person_name) between 1 and 80),
  relation     text not null check (relation in ('father', 'mother', 'guardian')),
  phone        text not null check (phone ~ '^[6-9]\d{9}$'),
  work         text
);

create table public.conversation_messages (
  id               uuid primary key default gen_random_uuid(),
  profile_a        uuid not null references public.profiles(id) on delete cascade,  -- the pair, sorted: a < b
  profile_b        uuid not null references public.profiles(id) on delete cascade,
  from_profile_id  uuid not null references public.profiles(id) on delete cascade,
  author_user_id   uuid references public.accounts(id) on delete set null,
  author_name      text not null,
  author_label     text not null,
  text             text not null check (char_length(text) between 1 and 1000),
  created_at       timestamptz not null default now(),
  check (profile_a < profile_b),
  check (from_profile_id in (profile_a, profile_b))
);
create index conversation_pair on public.conversation_messages (profile_a, profile_b, created_at);

create table public.notifications_seen (
  user_id          uuid references public.accounts(id) on delete cascade,
  notification_id  text not null,
  seen_at          timestamptz not null default now(),
  primary key (user_id, notification_id)
);

-- ───────────── Photos & reports ─────────────

create table public.profile_photos (
  id          uuid primary key default gen_random_uuid(),
  profile_id  uuid not null references public.profiles(id) on delete cascade,
  full_path   text not null,   -- storage profile-photos: {profile_id}/{id}.jpg
  thumb_path  text not null,   -- storage profile-photos: {profile_id}/{id}_thumb.jpg
  width       int not null,
  height      int not null,
  position    smallint not null default 0,
  created_at  timestamptz not null default now()
);
create index profile_photos_profile on public.profile_photos (profile_id, position);

create table public.saved_reports (
  id                uuid primary key default gen_random_uuid(),
  profile_id        uuid not null references public.profiles(id) on delete cascade,
  product           text not null check (product in ('porutham_report', 'full_report')),
  language          text not null check (language in ('ta', 'en')),
  pdf_path          text not null,
  match_profile_id  uuid references public.profiles(id) on delete set null,
  created_at        timestamptz not null default now()
);

-- ───────────── Housekeeping triggers ─────────────

create function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;
create trigger profiles_touch before update on public.profiles for each row execute function public.touch_updated_at();

create function public.sync_has_contact() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    update public.profiles set has_contact = false where id = old.profile_id;
    return old;
  end if;
  update public.profiles set has_contact = true where id = new.profile_id;
  return new;
end $$;
create trigger profile_contacts_flag after insert or update or delete on public.profile_contacts
  for each row execute function public.sync_has_contact();
