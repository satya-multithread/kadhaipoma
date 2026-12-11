-- Kadhaipoma serves Hindu families for now: every caste, and caste no bar (founder, 2026-12-11; it was Hindu, Jain,
-- Sikh and Buddhist in 20261210000011_community_scope). Mirrors SERVED_RELIGIONS in services/community.ts and SERVED
-- in supabase/functions/chat-open. Safe to run again: both functions are replaced in place, the trigger is unchanged.

create or replace function public.religion_served(r text) returns boolean language sql immutable as $$
  select r is null or trim(r) = '' or lower(trim(r)) = 'hindu';
$$;

create or replace function public.profiles_religion_gate() returns trigger
language plpgsql set search_path = '' as $$
begin
  if not public.religion_served(new.religion) then
    if tg_op = 'INSERT' or new.religion is distinct from old.religion then
      raise exception 'Kadhaipoma is open to Hindu families for now. We haven’t launched for your community yet, and we’ll let you know when we do.'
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

-- Any profile with another religion is hidden from now on (none on 2026-12-11; the trigger sets status and paused_by).
update public.profiles set updated_at = updated_at where not public.religion_served(religion);
