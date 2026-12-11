-- Kadhaipoma serves Hindu, Jain, Sikh and Buddhist families for now: every caste, and caste no bar (founder,
-- 2026-12-10). Families of other religions are not
-- turned away rudely; the app shows a "not yet launched for your community" screen and can add them to a list to
-- hear when we start for them. This migration is the server side of that rule, so every app build (old ones too)
-- keeps it:
--   1. A profile can't be given any other religion (error code KP001, which the app turns into that screen).
--   2. Existing profiles with another religion are hidden at once (status 'hidden', paused_by 'community'): out of
--      every feed, every match card and every new invite. Nothing is deleted.
--      Pending invites to or from them can't be answered, and no new messages can be sent.
--   3. If a family corrects the religion to one we serve, the profile comes back as it was.
--   4. community_waitlist: who asked to hear when we open for their community.
-- To open for another community later, change religion_served() in a new migration, together with
-- SERVED_RELIGIONS in services/community.ts.

create function public.religion_served(r text) returns boolean language sql immutable as $$
  select r is null or trim(r) = '' or lower(trim(r)) in ('hindu', 'jain', 'sikh', 'buddhist');
$$;

alter table public.profiles drop constraint if exists profiles_paused_by_check;
alter table public.profiles add constraint profiles_paused_by_check
  check (paused_by in ('family', 'no_answer', 'community'));

create function public.profiles_religion_gate() returns trigger
language plpgsql set search_path = '' as $$
begin
  if not public.religion_served(new.religion) then
    if tg_op = 'INSERT' or new.religion is distinct from old.religion then
      raise exception 'Kadhaipoma is open to Hindu, Jain, Sikh and Buddhist families for now. We haven’t launched for your community yet, and we’ll let you know when we do.'
        using errcode = 'KP001';
    end if;
    -- A profile that already had another religion stays hidden, whatever else changes (resume, still looking, …).
    -- (A draft without a date of birth stays a draft: it was never in anyone's feed.)
    new.status := case when new.date_of_birth is null then 'draft' else 'hidden' end;
    new.paused_by := 'community';
  elsif tg_op = 'UPDATE' and old.paused_by = 'community' then
    -- Religion corrected to one we serve: bring the profile back.
    new.status := case when new.date_of_birth is null then 'draft' else 'active' end;
    new.paused_by := null;
  end if;
  return new;
end $$;

create trigger profiles_religion_gate before insert or update on public.profiles
  for each row execute function public.profiles_religion_gate();

-- Existing tester profiles with another religion: hidden from now on (the trigger sets status and paused_by).
update public.profiles set updated_at = updated_at where not public.religion_served(religion);

-- No new invites, answers or messages involving a profile hidden for this reason (old app builds included).
create function public.community_open(p uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from public.profiles where id = p and paused_by = 'community');
$$;

create function public.interests_community_gate() returns trigger
language plpgsql set search_path = '' as $$
begin
  if not public.community_open(new.from_profile_id) or not public.community_open(new.to_profile_id) then
    raise exception 'This profile isn’t available any more.' using errcode = 'KP001';
  end if;
  return new;
end $$;
create trigger interests_community_gate before insert or update on public.interests
  for each row execute function public.interests_community_gate();

create function public.messages_community_gate() returns trigger
language plpgsql set search_path = '' as $$
begin
  if not public.community_open(new.profile_a) or not public.community_open(new.profile_b) then
    raise exception 'This profile isn’t available any more.' using errcode = 'KP001';
  end if;
  return new;
end $$;
create trigger messages_community_gate before insert on public.conversation_messages
  for each row execute function public.messages_community_gate();

-- ───────────── "Keep me updated" ─────────────

create table public.community_waitlist (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid unique references auth.users(id) on delete set null,
  religion    text not null check (char_length(religion) between 1 and 40),
  contact     text,          -- the email or phone they signed in with, so we can write even if they delete the account
  language    text check (language in ('en', 'ta')),
  created_at  timestamptz not null default now()
);
alter table public.community_waitlist enable row level security;   -- no policies: only the RPC below writes it

create function public.join_community_waitlist(p_religion text, p_language text default 'en') returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := public.require_user(); who text;
begin
  select coalesce(nullif(email, ''), phone) into who from auth.users where id = uid;
  insert into public.community_waitlist (user_id, religion, contact, language)
  values (uid, left(trim(coalesce(nullif(p_religion, ''), 'Other')), 40), who,
          case when p_language = 'ta' then 'ta' else 'en' end)
  on conflict (user_id) do update set religion = excluded.religion, contact = excluded.contact,
    language = excluded.language, created_at = now();
end $$;

revoke execute on function public.join_community_waitlist(text, text), public.profiles_religion_gate(),
  public.interests_community_gate(), public.messages_community_gate(), public.community_open(uuid) from public, anon, authenticated;
grant execute on function public.join_community_waitlist(text, text), public.religion_served(text) to authenticated;
