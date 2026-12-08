-- Invites can give more than one reason (tester feedback, 2026-12-08): the sender ticks one or more of the
-- predefined reasons, then still writes a line in their own words. `reasons` holds every reason picked;
-- `reason` keeps the first one so older app versions still read something sensible.

alter table public.interests add column reasons text[] not null default '{}';
update public.interests set reasons = array[reason] where cardinality(reasons) = 0;

create function public.interest_reason_ok(p text) returns boolean language sql immutable as $$
  select p in ('Our horoscopes match well', 'Similar family background and values', 'Education and career suit each other',
               'Same community and traditions', 'Lives in a city that works for us', 'We share interests and outlook');
$$;

create function public.send_interest(p_from uuid, p_to uuid, p_reasons text[], p_note text) returns public.interests
language plpgsql security definer set search_path = '' as $$
declare uid uuid := public.require_user(); me public.profiles; them public.profiles; r public.interests; used int;
        picked text[];
begin
  select * into me from public.profiles where id = p_from;
  if not found then raise exception 'Profile not found'; end if;
  if not public.can_decide_for(p_from) then
    raise exception '% is on the app, so only % can send invites and answer them.', split_part(me.full_name, ' ', 1), split_part(me.full_name, ' ', 1);
  end if;
  if me.marital_status is null or me.religion is null or me.partner_religion is null or me.mother_tongue is null
     or cardinality(me.languages_known) = 0 or me.city is null or me.education is null or me.employment_type is null
     or me.height_cm is null or me.diet is null then
    raise exception 'Finish the profile first, so the other family knows the basics.';
  end if;
  select * into them from public.profiles where id = p_to;
  if not found or them.status <> 'active' then raise exception 'This profile isn’t available any more.'; end if;
  select * into r from public.interests where from_profile_id = p_from and to_profile_id = p_to;
  if found then return r; end if;
  -- One or more of the predefined reasons, each once, in the order given.
  select coalesce(array_agg(x order by n), '{}') into picked
    from (select distinct on (x) x, n from unnest(coalesce(p_reasons, '{}')) with ordinality as u(x, n) order by x, n) d;
  if cardinality(picked) = 0 or exists (select 1 from unnest(picked) x where not public.interest_reason_ok(x)) then
    raise exception 'Pick why you’d like to talk.';
  end if;
  if char_length(trim(coalesce(p_note, ''))) < 25 then raise exception 'Write a line in your own words (at least 25 characters).'; end if;
  if char_length(trim(p_note)) > 200 then raise exception 'Keep the note under 200 characters.'; end if;
  select count(*) into used from public.interests where from_profile_id = p_from and created_at > now() - interval '7 days';
  if used >= 20 then raise exception 'You’ve sent 20 invites this week. You can send more in a few days.'; end if;
  insert into public.interests (from_profile_id, to_profile_id, sent_by, reason, reasons, note)
  values (p_from, p_to, uid, picked[1], picked, trim(p_note)) returning * into r;
  return r;
end $$;

-- The one-reason version stays for app versions that haven't updated yet; it now goes through the new one.
create or replace function public.send_interest(p_from uuid, p_to uuid, p_reason text, p_note text) returns public.interests
language sql security definer set search_path = '' as $$
  select public.send_interest(p_from, p_to, array[p_reason]::text[], p_note);
$$;

revoke all on function public.send_interest(uuid, uuid, text[], text) from public, anon;
grant execute on function public.send_interest(uuid, uuid, text[], text) to authenticated;
