-- RPCs: every multi-step rule in one place, run as one transaction. Each checks the caller with the helpers in
-- 20261207000002_access.sql. JSON keys are camelCase so they map straight onto types/domain.ts.

create function public.require_user() returns uuid language plpgsql stable set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Please sign in again.' using errcode = '28000'; end if;
  return auth.uid();
end $$;

create function public.age_from(dob date) returns int language sql stable as $$
  select case when dob is null then null else extract(year from age(current_date, dob))::int end;
$$;

-- ───────────── Profile as its own family sees it ─────────────

create function public.own_profile_json(p public.profiles) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_strip_nulls(jsonb_build_object(
    'id', p.id, 'candidateUserId', p.candidate_user_id, 'createdBy', p.created_by, 'status', p.status,
    'fullName', p.full_name, 'gender', p.gender, 'maritalStatus', p.marital_status,
    'heightCm', p.height_cm, 'city', p.city, 'religion', p.religion, 'community', p.community,
    'subCaste', p.sub_caste, 'motherTongue', p.mother_tongue, 'diet', p.diet,
    'partnerReligion', p.partner_religion, 'partnerCaste', p.partner_caste, 'partnerCastes', to_jsonb(p.partner_castes),
    'previousPartnerCaste', p.previous_partner_caste, 'educationLevel', p.education_level, 'education', p.education,
    'profession', p.profession, 'employmentType', p.employment_type, 'employer', p.employer, 'workCity', p.work_city,
    'siblings', p.siblings, 'usesAstrology', p.uses_astrology, 'about', p.about, 'familyDetails', p.family_details,
    'partnerPrefs', p.partner_prefs, 'photoVisibility', p.photo_visibility, 'blurPhotos', p.blur_photos,
    'hasContact', p.has_contact, 'verifiedAt', p.verified_at, 'lastActiveAt', p.last_active_at,
    'checkAskedAt', p.check_asked_at, 'lastCheckAt', p.last_check_at, 'checkAnswer', p.check_answer,
    'pausedBy', p.paused_by, 'marriedThroughUs', p.married_through_us, 'createdAt', p.created_at,
    'income', (select income from public.profile_private where profile_id = p.id),
    'photos', (select coalesce(jsonb_agg(jsonb_build_object('id', ph.id, 'uri', ph.full_path, 'thumbUri', ph.thumb_path,
                 'width', ph.width, 'height', ph.height, 'addedAt', ph.created_at) order by ph.position, ph.created_at), '[]')
               from public.profile_photos ph where ph.profile_id = p.id)
  )) || jsonb_build_object('dateOfBirth', p.date_of_birth, 'languagesKnown', to_jsonb(p.languages_known));
$$;
revoke execute on function public.own_profile_json(public.profiles) from public, anon, authenticated;

-- Profiles this user can act for: their own first, then the ones they're linked to.
create function public.my_profiles() returns setof jsonb
language sql stable security definer set search_path = '' as $$
  select public.own_profile_json(p) from public.profiles p
  where p.candidate_user_id = auth.uid()
     or exists (select 1 from public.family_links l where l.profile_id = p.id and l.guardian_user_id = auth.uid() and l.status = 'active')
  order by (p.candidate_user_id = auth.uid()) desc nulls last, p.created_at;
$$;

create function public.my_profile(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare r public.profiles;
begin
  if not public.is_member_of(p_id) then raise exception 'Profile not found'; end if;
  select * into r from public.profiles where id = p_id;
  return public.own_profile_json(r);
end $$;

-- ───────────── Sign-up ─────────────

-- End of the sign-up chat: the account (with its role), a draft profile, and the guardian's family link.
create function public.create_account_and_profile(
  p_profile_for text, p_full_name text, p_gender text, p_guardian_name text default null, p_relationship text default null
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := public.require_user();
  is_self boolean := p_profile_for = 'self';
  prof public.profiles;
begin
  if exists (select 1 from public.accounts where id = uid) then raise exception 'You already have an account.'; end if;
  if not is_self and (coalesce(trim(p_guardian_name), '') = '' or p_relationship is null) then
    raise exception 'A guardian needs their own name and relationship';
  end if;
  insert into public.accounts (id, role, full_name, onboarding_step)
  values (uid, case when is_self then 'candidate' else 'family_guardian' end,
          trim(case when is_self then p_full_name else p_guardian_name end), 'birth');
  insert into public.profiles (candidate_user_id, created_by, full_name, gender)
  values (case when is_self then uid end, uid, trim(p_full_name), p_gender) returning * into prof;
  if not is_self then
    insert into public.family_links (profile_id, guardian_user_id, relationship) values (prof.id, uid, p_relationship);
  end if;
  return public.own_profile_json(prof);
end $$;

-- A parent adds another son or daughter on the same account.
create function public.add_child_profile(p_full_name text, p_gender text, p_relationship text default 'father') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := public.require_user(); prof public.profiles;
begin
  if not exists (select 1 from public.accounts where id = uid and role = 'family_guardian')
     or not exists (select 1 from public.family_links where guardian_user_id = uid and status = 'active' and relationship in ('father', 'mother')) then
    raise exception 'Only a parent can add another son or daughter.';
  end if;
  insert into public.profiles (created_by, full_name, gender) values (uid, trim(p_full_name), p_gender) returning * into prof;
  insert into public.family_links (profile_id, guardian_user_id, relationship)
  values (prof.id, uid, case when p_relationship in ('father', 'mother') then p_relationship else 'father' end);
  return public.own_profile_json(prof);
end $$;

-- ───────────── Editing ─────────────

-- Saves the given fields (camelCase keys, as in types/domain.ts Profile). Only the fields listed here can change;
-- status, verification and the "still looking?" columns have their own RPCs. Family only, never well-wishers.
create function public.update_profile_fields(p_id uuid, patch jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r public.profiles;
  has boolean;
begin
  perform public.require_user();
  if not public.is_family_of(p_id) then raise exception 'You can’t edit this profile.'; end if;
  update public.profiles set
    full_name        = case when patch ? 'fullName' then trim(patch->>'fullName') else full_name end,
    marital_status   = case when patch ? 'maritalStatus' then patch->>'maritalStatus' else marital_status end,
    height_cm        = case when patch ? 'heightCm' then (patch->>'heightCm')::smallint else height_cm end,
    city             = case when patch ? 'city' then nullif(trim(patch->>'city'), '') else city end,
    religion         = case when patch ? 'religion' then patch->>'religion' else religion end,
    community        = case when patch ? 'community' then nullif(trim(patch->>'community'), '') else community end,
    sub_caste        = case when patch ? 'subCaste' then nullif(trim(patch->>'subCaste'), '') else sub_caste end,
    mother_tongue    = case when patch ? 'motherTongue' then patch->>'motherTongue' else mother_tongue end,
    languages_known  = case when patch ? 'languagesKnown' then array(select jsonb_array_elements_text(patch->'languagesKnown')) else languages_known end,
    diet             = case when patch ? 'diet' then patch->>'diet' else diet end,
    partner_religion = case when patch ? 'partnerReligion' then patch->>'partnerReligion' else partner_religion end,
    partner_caste    = case when patch ? 'partnerCaste' then patch->>'partnerCaste' else partner_caste end,
    partner_castes   = case when patch ? 'partnerCastes' then array(select jsonb_array_elements_text(coalesce(nullif(patch->'partnerCastes', 'null'), '[]'))) else partner_castes end,
    previous_partner_caste = case when patch ? 'previousPartnerCaste' then nullif(patch->'previousPartnerCaste', 'null') else previous_partner_caste end,
    education_level  = case when patch ? 'educationLevel' then nullif(patch->>'educationLevel', '') else education_level end,
    education        = case when patch ? 'education' then nullif(trim(patch->>'education'), '') else education end,
    profession       = case when patch ? 'profession' then nullif(trim(patch->>'profession'), '') else profession end,
    employment_type  = case when patch ? 'employmentType' then patch->>'employmentType' else employment_type end,
    employer         = case when patch ? 'employer' then nullif(trim(patch->>'employer'), '') else employer end,
    work_city        = case when patch ? 'workCity' then nullif(trim(patch->>'workCity'), '') else work_city end,
    siblings         = case when patch ? 'siblings' then nullif(patch->'siblings', 'null') else siblings end,
    uses_astrology   = case when patch ? 'usesAstrology' then (patch->>'usesAstrology')::boolean else uses_astrology end,
    about            = case when patch ? 'about' then nullif(trim(patch->>'about'), '') else about end,
    family_details   = case when patch ? 'familyDetails' then nullif(patch->'familyDetails', 'null') else family_details end,
    partner_prefs    = case when patch ? 'partnerPrefs' then nullif(patch->'partnerPrefs', 'null') else partner_prefs end,
    photo_visibility = case when patch ? 'photoVisibility' then patch->>'photoVisibility' else photo_visibility end
  where id = p_id returning * into r;
  if patch ? 'income' then
    insert into public.profile_private (profile_id, income) values (p_id, nullif(patch->'income', 'null'))
    on conflict (profile_id) do update set income = excluded.income;
  end if;
  -- The bride/groom's own account carries their name too.
  if patch ? 'fullName' and r.candidate_user_id is not null then
    update public.accounts set full_name = r.full_name where id = r.candidate_user_id;
  end if;
  return public.own_profile_json(r);
end $$;

-- Birth details + horoscope summary (or none, when the family doesn't follow astrology). Publishes a draft profile:
-- it enters other families' feeds once it has a date of birth.
create function public.save_birth(p_id uuid, p_birth jsonb, p_horoscope jsonb, p_uses_astrology boolean, p_next_step text default null)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r public.profiles; uid uuid := public.require_user(); dob date;
begin
  if not public.is_family_of(p_id) then raise exception 'You can’t edit this profile.'; end if;
  dob := coalesce(p_birth->>'birthDate', p_birth->>'dateOfBirth')::date;
  if dob is null then raise exception 'Pick the date of birth'; end if;
  if public.age_from(dob) < 18 then raise exception 'The bride or groom must be at least 18.'; end if;
  if p_birth ? 'birthTime' then
    insert into public.birth_details (profile_id, birth_date, birth_time, birth_place, birth_latitude, birth_longitude, birth_timezone)
    values (p_id, dob, p_birth->>'birthTime', p_birth->>'birthPlace', (p_birth->>'birthLatitude')::float8,
            (p_birth->>'birthLongitude')::float8, p_birth->>'birthTimezone')
    on conflict (profile_id) do update set birth_date = excluded.birth_date, birth_time = excluded.birth_time,
      birth_place = excluded.birth_place, birth_latitude = excluded.birth_latitude,
      birth_longitude = excluded.birth_longitude, birth_timezone = excluded.birth_timezone;
  end if;
  if p_horoscope is not null and p_horoscope <> 'null' then
    insert into public.horoscopes (profile_id, rasi, nakshatra, pada, lagna, doshas, source, porutham_key, birth_chart_path, chart)
    values (p_id, p_horoscope->>'rasi', p_horoscope->>'nakshatra', (p_horoscope->>'pada')::smallint, p_horoscope->>'lagna',
            coalesce(p_horoscope->'doshas', '[]'), p_horoscope->>'source', p_horoscope->'poruthamKey',
            p_horoscope->>'birthChartPath', p_horoscope->'chart')
    on conflict (profile_id) do update set rasi = excluded.rasi, nakshatra = excluded.nakshatra, pada = excluded.pada,
      lagna = excluded.lagna, doshas = excluded.doshas, source = excluded.source, porutham_key = excluded.porutham_key,
      birth_chart_path = excluded.birth_chart_path, chart = excluded.chart, generated_at = now();
  end if;
  update public.profiles set date_of_birth = dob, uses_astrology = p_uses_astrology,
    status = case when status = 'draft' then 'active' else status end
  where id = p_id returning * into r;
  if p_next_step is not null then
    update public.accounts set onboarding_step = p_next_step where id = uid;
  end if;
  return public.own_profile_json(r);
end $$;

-- ───────────── "Still looking?" and pausing ─────────────

create function public.set_profile_status(p_id uuid, p_action text, p_flag boolean default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r public.profiles;
begin
  perform public.require_user();
  if not public.is_family_of(p_id) then raise exception 'Only the family running this profile can change this.'; end if;
  select * into r from public.profiles where id = p_id;
  if r.status = 'draft' then raise exception 'Finish the birth details first.'; end if;
  if p_action = 'still_looking' then
    update public.profiles set status = 'active', paused_by = null, last_check_at = now(), check_answer = 'still_looking' where id = p_id;
  elsif p_action = 'married' then
    update public.profiles set status = 'married', paused_by = null, last_check_at = now(), check_answer = 'married' where id = p_id;
  elsif p_action = 'paused' then
    update public.profiles set status = 'paused', paused_by = 'family', last_check_at = now(), check_answer = 'paused' where id = p_id;
  elsif p_action = 'pause' then
    if p_flag then update public.profiles set status = 'paused', paused_by = 'family' where id = p_id;
    else update public.profiles set status = 'active', paused_by = null, last_check_at = now(), check_answer = 'still_looking' where id = p_id;
    end if;
  elsif p_action = 'undo_married' then
    update public.profiles set status = 'active', check_answer = 'still_looking', married_through_us = null where id = p_id;
  elsif p_action = 'married_through_us' then
    update public.profiles set married_through_us = p_flag where id = p_id;
  else
    raise exception 'Unknown action';
  end if;
  select * into r from public.profiles where id = p_id;
  return public.own_profile_json(r);
end $$;

-- Opening the app counts as activity on every profile this person runs (not as a well-wisher).
create function public.mark_active() returns void
language sql security definer set search_path = '' as $$
  update public.profiles p set last_active_at = now() where public.is_family_of(p.id);
$$;

-- The quarterly check. Run daily by pg_cron (see 20261207000005_jobs.sql), never by the app.
create function public.run_status_check() returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set status = 'paused', paused_by = 'no_answer'
  where status = 'active' and check_asked_at is not null
    and (last_check_at is null or last_check_at < check_asked_at)
    and check_asked_at < now() - interval '30 days';
  update public.profiles set check_asked_at = now()
  where status = 'active'
    and not (check_asked_at is not null and (last_check_at is null or last_check_at < check_asked_at))
    and coalesce(last_active_at, created_at) < now() - interval '60 days'
    and coalesce(last_check_at, check_asked_at, '-infinity') < now() - interval '90 days';
end $$;
revoke execute on function public.run_status_check() from public, anon, authenticated;

-- ───────────── Matches feed ─────────────

create function public.accepts_bg(w public.profiles, o public.profiles) returns boolean
language sql stable set search_path = '' as $$
  select
    not (w.partner_religion = 'same' and coalesce(w.religion, '') <> '' and lower(trim(w.religion)) <> lower(trim(coalesce(o.religion, ''))))
    and (
      coalesce(w.community, '') = ''
      or coalesce(w.partner_caste, 'any') = 'any'
      or (w.partner_caste = 'same' and lower(trim(w.community)) = lower(trim(coalesce(o.community, ''))))
      or (w.partner_caste = 'chosen' and lower(trim(coalesce(o.community, ''))) in (
            select lower(trim(c)) from unnest(array_append(w.partner_castes, w.community)) c))
    );
$$;

-- Must be in step with EDUCATION_LEVELS in services/onboardingScript.ts.
create function public.education_rank(level text) returns int language sql immutable as $$
  select array_position(array['10th or below', '12th', 'Diploma / ITI', 'Bachelor’s degree', 'Master’s degree',
                              'Professional degree (MBBS, CA, Law)', 'Doctorate (PhD)'], level);
$$;

-- Whether `o` meets every must-have in `w`'s partner preferences. Unknown values never rule anyone out.
create function public.meets_must_haves(w public.profiles, o public.profiles) returns boolean
language plpgsql stable set search_path = '' as $$
declare pr jsonb := w.partner_prefs; must jsonb; a int := public.age_from(o.date_of_birth);
begin
  if pr is null then return true; end if;
  must := coalesce(pr->'mustHave', '[]');
  if must ? 'age' and a is not null then
    if pr ? 'ageMin' and a < (pr->>'ageMin')::int then return false; end if;
    if pr ? 'ageMax' and a > (pr->>'ageMax')::int then return false; end if;
  end if;
  if must ? 'height' and o.height_cm is not null then
    if pr ? 'heightMinCm' and o.height_cm < (pr->>'heightMinCm')::int then return false; end if;
    if pr ? 'heightMaxCm' and o.height_cm > (pr->>'heightMaxCm')::int then return false; end if;
  end if;
  if must ? 'education' and pr ? 'educationMin' and o.education_level is not null
     and public.education_rank(o.education_level) is not null and public.education_rank(pr->>'educationMin') is not null
     and public.education_rank(o.education_level) < public.education_rank(pr->>'educationMin') then return false; end if;
  if must ? 'maritalStatus' and jsonb_array_length(coalesce(pr->'maritalStatus', '[]')) > 0 and o.marital_status is not null
     and not (pr->'maritalStatus') ? o.marital_status then return false; end if;
  if must ? 'location' and jsonb_array_length(coalesce(pr->'locations', '[]')) > 0 and o.city is not null
     and not exists (select 1 from jsonb_array_elements_text(pr->'locations') c where lower(trim(c)) = lower(trim(o.city))) then return false; end if;
  if must ? 'diet' and jsonb_array_length(coalesce(pr->'diet', '[]')) > 0 and o.diet is not null
     and not (pr->'diet') ? o.diet then return false; end if;
  return true;
end $$;

-- Two profiles run by the same family member never see each other.
create function public.same_family(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.family_links la join public.family_links lb on la.guardian_user_id = lb.guardian_user_id
    where la.profile_id = a and lb.profile_id = b and la.status = 'active' and lb.status = 'active'
      and la.relationship <> 'other' and lb.relationship <> 'other');
$$;

-- Another family's profile as `viewer` may see it (MatchProfile minus porutham and reasons, which the app adds).
-- Never carries partner preferences, exact date of birth, income, contacts or verification details.
create function public.match_card(o public.profiles, viewer uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_strip_nulls(jsonb_build_object(
    'id', o.id, 'name', o.full_name, 'age', public.age_from(o.date_of_birth), 'gender', o.gender,
    'heightCm', coalesce(o.height_cm, 165), 'city', coalesce(o.city, ''), 'religion', coalesce(o.religion, ''),
    'community', o.community, 'motherTongue', coalesce(o.mother_tongue, ''), 'languagesKnown', to_jsonb(o.languages_known),
    'maritalStatus', coalesce(o.marital_status, 'never_married'), 'diet', coalesce(o.diet, 'vegetarian'),
    'education', coalesce(o.education, ''), 'profession', coalesce(o.profession, ''),
    'rasi', case when o.uses_astrology then coalesce(h.rasi, '') else '' end,
    'nakshatra', case when o.uses_astrology then coalesce(h.nakshatra, '') else '' end,
    'sharesHoroscope', o.uses_astrology, 'siblings', o.siblings, 'verified', o.verified_at is not null,
    'hasPhoto', exists (select 1 from public.profile_photos where profile_id = o.id),
    'photos', case when o.photo_visibility = 'everyone' or public.accepted_between(viewer, o.id) then
                (select coalesce(jsonb_agg(jsonb_build_object('uri', ph.full_path, 'thumbUri', ph.thumb_path,
                   'width', ph.width, 'height', ph.height) order by ph.position, ph.created_at), '[]')
                 from public.profile_photos ph where ph.profile_id = o.id)
              else '[]'::jsonb end,
    'managedBy', case when o.candidate_user_id is null then 'family' else 'self' end,
    'about', o.about, 'familyDetails', o.family_details,
    'familyWords', (select coalesce(jsonb_agg(jsonb_build_object('by', a.full_name,
                       'relationshipLabel', coalesce(l.relationship_label, l.relationship), 'text', l.about)), '[]')
                    from public.family_links l join public.accounts a on a.id = l.guardian_user_id
                    where l.profile_id = o.id and l.status = 'active' and coalesce(l.about, '') <> ''),
    'joinedAt', o.created_at,
    'reasons', '[]'::jsonb
  ))
  from (select 1) one left join public.horoscopes h on h.profile_id = o.id;
$$;
revoke execute on function public.match_card(public.profiles, uuid) from public, anon, authenticated;

-- The feed for a profile the caller acts for: active, opposite gender, not the same family, religion/caste and
-- must-haves applied both ways, nobody the caller hid. Filters and order are applied in the app.
create function public.discover_profiles(for_profile uuid) returns setof jsonb
language plpgsql stable security definer set search_path = '' as $$
declare me public.profiles;
begin
  perform public.require_user();
  if not public.is_member_of(for_profile) then raise exception 'You aren’t linked to this profile.'; end if;
  select * into me from public.profiles where id = for_profile;
  return query
    select public.match_card(o, me.id) from public.profiles o
    where o.status = 'active' and o.gender <> me.gender and o.id <> me.id
      and (not o.uses_astrology or exists (select 1 from public.horoscopes where profile_id = o.id))
      and not public.same_family(me.id, o.id)
      and not exists (select 1 from public.hidden_profiles hp where hp.user_id = auth.uid() and hp.hidden_id = o.id)
      and public.accepts_bg(me, o) and public.accepts_bg(o, me)
      and public.meets_must_haves(me, o) and public.meets_must_haves(o, me)
    order by o.created_at desc
    limit 500;
end $$;

-- One profile, even if it left the feed after a preference changed (a shortlisted or invited profile still opens).
-- Only active profiles, or ones with an invite between the two.
create function public.get_match(for_profile uuid, match_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare o public.profiles;
begin
  perform public.require_user();
  if not public.is_member_of(for_profile) then raise exception 'You aren’t linked to this profile.'; end if;
  select * into o from public.profiles where id = match_id;
  if not found or o.id = for_profile then return null; end if;
  if o.status <> 'active' and not exists (
       select 1 from public.interests where (from_profile_id = for_profile and to_profile_id = match_id)
                                          or (from_profile_id = match_id and to_profile_id = for_profile)) then
    return null;
  end if;
  return public.match_card(o, for_profile);
end $$;

-- Names (and the verified tick) for ids the app already holds: bell, hidden list, purchases, "no longer available".
create function public.profile_names(ids uuid[]) returns table (id uuid, full_name text, status text, verified boolean)
language sql stable security definer set search_path = '' as $$
  select p.id, p.full_name, case when p.status in ('active', 'draft') then p.status else 'unavailable' end,
         p.verified_at is not null
  from public.profiles p where p.id = any(ids) and auth.uid() is not null;
$$;

-- ───────────── Invites between families ─────────────

create function public.send_interest(p_from uuid, p_to uuid, p_reason text, p_note text) returns public.interests
language plpgsql security definer set search_path = '' as $$
declare uid uuid := public.require_user(); me public.profiles; them public.profiles; r public.interests; used int;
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
  if p_reason not in ('Our horoscopes match well', 'Similar family background and values', 'Education and career suit each other',
                      'Same community and traditions', 'Lives in a city that works for us', 'We share interests and outlook') then
    raise exception 'Pick why you’d like to talk.';
  end if;
  if char_length(trim(coalesce(p_note, ''))) < 25 then raise exception 'Write a line in your own words (at least 25 characters).'; end if;
  if char_length(trim(p_note)) > 200 then raise exception 'Keep the note under 200 characters.'; end if;
  select count(*) into used from public.interests where from_profile_id = p_from and created_at > now() - interval '7 days';
  if used >= 20 then raise exception 'You’ve sent 20 invites this week. You can send more in a few days.'; end if;
  insert into public.interests (from_profile_id, to_profile_id, sent_by, reason, note)
  values (p_from, p_to, uid, p_reason, trim(p_note)) returning * into r;
  return r;
end $$;

create function public.respond_to_interest(p_profile uuid, p_interest uuid, p_accept boolean) returns public.interests
language plpgsql security definer set search_path = '' as $$
declare uid uuid := public.require_user(); r public.interests; me public.profiles;
begin
  select * into me from public.profiles where id = p_profile;
  if not public.can_decide_for(p_profile) then
    raise exception '% is on the app, so only % can send invites and answer them.', split_part(me.full_name, ' ', 1), split_part(me.full_name, ' ', 1);
  end if;
  select * into r from public.interests where id = p_interest and to_profile_id = p_profile;
  if not found then raise exception 'This invite isn’t available any more.'; end if;
  if r.status <> 'pending' then return r; end if;
  update public.interests set status = case when p_accept then 'accepted' else 'declined' end,
    responded_at = now(), responded_by = uid
  where id = p_interest returning * into r;
  return r;
end $$;

-- The other family's contact: name and relation, number masked until an invite between the two is accepted.
create function public.contact_card(p_viewer uuid, p_other uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare c public.profile_contacts; fd jsonb; work text; open boolean;
begin
  perform public.require_user();
  if not public.is_member_of(p_viewer) then return null; end if;
  select * into c from public.profile_contacts where profile_id = p_other;
  if not found then return null; end if;
  select family_details into fd from public.profiles where id = p_other;
  work := coalesce(c.work, case c.relation when 'father' then fd->>'fatherOccupation' when 'mother' then fd->>'motherOccupation' end);
  open := public.accepted_between(p_viewer, p_other);
  return jsonb_strip_nulls(jsonb_build_object(
    'personName', c.person_name, 'relation', c.relation, 'work', work, 'revealed', open,
    'phoneText', case when open then '+91 ' || substr(c.phone, 1, 5) || ' ' || substr(c.phone, 6) else '+91 ***** ***' || right(c.phone, 2) end,
    'dial', case when open then '+91' || c.phone end));
end $$;

-- ───────────── Conversations ─────────────

create function public.send_message(p_mine uuid, p_other uuid, p_text text) returns public.conversation_messages
language plpgsql security definer set search_path = '' as $$
declare uid uuid := public.require_user(); me public.profiles; l public.family_links; acc public.accounts;
  r public.conversation_messages; clean text := trim(coalesce(p_text, ''));
begin
  if clean = '' then raise exception 'Type a message first.'; end if;
  if char_length(clean) > 1000 then raise exception 'Keep it under 1000 characters.'; end if;
  if not public.accepted_between(p_mine, p_other) then raise exception 'The conversation opens once an invite is accepted.'; end if;
  if not public.is_family_of(p_mine) then raise exception 'Only the family can write here.'; end if;
  select * into me from public.profiles where id = p_mine;
  select * into l from public.family_links where profile_id = p_mine and guardian_user_id = uid and status = 'active';
  select * into acc from public.accounts where id = uid;
  insert into public.conversation_messages (profile_a, profile_b, from_profile_id, author_user_id, author_name, author_label, text)
  values (least(p_mine, p_other), greatest(p_mine, p_other), p_mine, uid, split_part(coalesce(acc.full_name, 'Family'), ' ', 1),
          case when me.candidate_user_id = uid then case when me.gender = 'female' then 'Bride' else 'Groom' end
               else coalesce(l.relationship_label, initcap(l.relationship), 'Family') end,
          clean)
  returning * into r;
  return r;
end $$;

-- ───────────── Family invites ─────────────

create function public.new_invite_code() returns text language plpgsql volatile set search_path = '' as $$
declare alphabet text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; c text;
begin
  loop
    c := '';
    for i in 1..6 loop c := c || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1); end loop;
    exit when not exists (select 1 from public.family_invites where code = c);
  end loop;
  return c;
end $$;

create function public.create_invite(p_profile uuid, p_invited_as text, p_method text, p_identifier text default '')
returns public.family_invites
language plpgsql security definer set search_path = '' as $$
declare uid uuid := public.require_user(); r public.family_invites; prof public.profiles;
begin
  if not public.is_family_of(p_profile) then raise exception 'Friends and well-wishers can’t invite others.'; end if;
  select * into prof from public.profiles where id = p_profile;
  if p_invited_as = 'candidate' and prof.candidate_user_id is not null then raise exception 'They’re already on this profile.'; end if;
  if p_method = 'code' then
    insert into public.family_invites (profile_id, invited_by, invited_as, method, code, expires_at)
    values (p_profile, uid, p_invited_as, 'code', public.new_invite_code(), now() + interval '7 days') returning * into r;
    return r;
  end if;
  if exists (select 1 from auth.users u where lower(u.email) = lower(p_identifier) or u.phone = ltrim(p_identifier, '+'))
     and exists (select 1 from auth.users u join public.accounts a on a.id = u.id
                 where (lower(u.email) = lower(p_identifier) or u.phone = ltrim(p_identifier, '+'))
                   and (prof.candidate_user_id = a.id or exists (select 1 from public.family_links fl
                          where fl.profile_id = p_profile and fl.guardian_user_id = a.id and fl.status = 'active'))) then
    raise exception 'They’re already on this profile.';
  end if;
  update public.family_invites set invited_as = p_invited_as
  where profile_id = p_profile and identifier = p_identifier and status = 'pending' returning * into r;
  if found then return r; end if;
  insert into public.family_invites (profile_id, invited_by, invited_as, method, identifier)
  values (p_profile, uid, p_invited_as, p_method, p_identifier) returning * into r;
  return r;
end $$;

create function public.pending_invite_json(i public.family_invites) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'invite', jsonb_strip_nulls(jsonb_build_object('id', i.id, 'profileId', i.profile_id, 'invitedBy', i.invited_by,
               'invitedAs', i.invited_as, 'method', i.method, 'identifier', i.identifier, 'code', i.code,
               'expiresAt', i.expires_at, 'status', i.status, 'createdAt', i.created_at)),
    'profileName', p.full_name, 'profileGender', p.gender,
    'invitedByName', coalesce((select full_name from public.accounts where id = i.invited_by), 'Your family'),
    'invitedBySelf', p.candidate_user_id is not distinct from i.invited_by and i.invited_by is not null)
  from public.profiles p where p.id = i.profile_id;
$$;
revoke execute on function public.pending_invite_json(public.family_invites) from public, anon, authenticated;

create function public.find_invite_by_code(p_code text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare i public.family_invites;
begin
  perform public.require_user();
  select * into i from public.family_invites where code = upper(regexp_replace(p_code, '[^A-Za-z0-9]', '', 'g'));
  if not found then raise exception 'That code doesn’t match an invite. Check it with the person who sent it.'; end if;
  if i.status = 'joined' then raise exception 'This code has already been used.'; end if;
  if i.status <> 'pending' or i.expires_at < now() then raise exception 'This code has expired. Ask them to send a new one.'; end if;
  return public.pending_invite_json(i);
end $$;

-- The open invite for the signed-in person's own email or phone, if any.
create function public.find_my_invite() returns jsonb
language sql stable security definer set search_path = '' as $$
  select public.pending_invite_json(i) from public.family_invites i, auth.users u
  where u.id = auth.uid() and i.status = 'pending' and i.method <> 'code'
    and (i.identifier = lower(u.email) or i.identifier = '+' || u.phone or i.identifier = u.phone)
    and (i.expires_at is null or i.expires_at > now())
  order by i.created_at desc limit 1;
$$;

create function public.open_invite_for_me(p_invite uuid) returns public.family_invites
language plpgsql stable security definer set search_path = '' as $$
declare i public.family_invites; u auth.users;
begin
  select * into i from public.family_invites where id = p_invite and status = 'pending' and (expires_at is null or expires_at > now());
  select * into u from auth.users where id = auth.uid();
  if i.id is null or (i.method <> 'code' and i.identifier not in (lower(coalesce(u.email, '')), '+' || coalesce(u.phone, ''), coalesce(u.phone, ''))) then
    raise exception 'This invitation is no longer open.';
  end if;
  if exists (select 1 from public.accounts where id = auth.uid()) then
    raise exception 'You already have an account. Ask them to invite you by phone or email.';
  end if;
  return i;
end $$;
revoke execute on function public.open_invite_for_me(uuid) from public, anon, authenticated;

-- The bride/groom joins the profile their family started and takes over sending and answering invites.
create function public.claim_own_profile(p_invite uuid, p_full_name text) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := public.require_user(); i public.family_invites; name text := trim(coalesce(p_full_name, ''));
begin
  i := public.open_invite_for_me(p_invite);
  if i.invited_as <> 'candidate' then raise exception 'This invitation is no longer open.'; end if;
  if exists (select 1 from public.profiles where id = i.profile_id and candidate_user_id is not null) then
    raise exception 'This profile already has its bride or groom.';
  end if;
  if char_length(name) < 2 then raise exception 'Please type your name.'; end if;
  insert into public.accounts (id, role, full_name, onboarding_step) values (uid, 'candidate', name, 'done');
  update public.profiles set candidate_user_id = uid, full_name = name where id = i.profile_id;
  update public.family_invites set status = 'joined' where id = i.id;
end $$;

-- A family member or well-wisher joins with only their name, relationship and a few lines about the bride/groom.
create function public.accept_family_invite(p_invite uuid, p_full_name text, p_relationship text, p_label text, p_about text)
returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := public.require_user(); i public.family_invites;
begin
  i := public.open_invite_for_me(p_invite);
  if i.invited_as = 'candidate' then raise exception 'This invitation is for the bride or groom.'; end if;
  if char_length(trim(coalesce(p_full_name, ''))) < 2 then raise exception 'Enter your name'; end if;
  if char_length(trim(coalesce(p_about, ''))) not between 30 and 600 then raise exception 'Write a few lines (at least 30 characters)'; end if;
  insert into public.accounts (id, role, full_name, onboarding_step) values (uid, 'family_guardian', trim(p_full_name), 'done');
  insert into public.family_links (profile_id, guardian_user_id, relationship, relationship_label, about)
  values (i.profile_id, uid, p_relationship, p_label, trim(p_about));
  update public.family_invites set status = 'joined' where id = i.id;
end $$;

-- ───────────── Delete my account ─────────────

-- Removes the account and every profile it runs alone. A profile someone else still runs stays; only this
-- person's link goes. Deleting the auth user cascades to the account, links, hidden list and read marks.
create function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := public.require_user(); p record;
begin
  if exists (select 1 from public.family_links where guardian_user_id = uid and status = 'active' and relationship = 'other')
     and not exists (select 1 from public.family_links where guardian_user_id = uid and status = 'active' and relationship <> 'other')
     and not exists (select 1 from public.profiles where candidate_user_id = uid) then
    raise exception 'Friends and well-wishers can sign out instead.';
  end if;
  for p in select * from public.profiles pr
           where pr.candidate_user_id = uid
              or exists (select 1 from public.family_links l where l.profile_id = pr.id and l.guardian_user_id = uid) loop
    if exists (select 1 from public.family_links l where l.profile_id = p.id and l.guardian_user_id <> uid
                 and l.status = 'active' and l.relationship <> 'other')
       or (p.candidate_user_id is not null and p.candidate_user_id <> uid) then
      if p.candidate_user_id = uid then update public.profiles set candidate_user_id = null where id = p.id; end if;
    else
      delete from public.profiles where id = p.id;
    end if;
  end loop;
  delete from auth.users where id = uid;
end $$;

-- The profiles delete_my_account() will remove (the ones nobody else runs), so the app can first delete their photo
-- files through the Storage API while it still may.
create function public.account_deletion_plan() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select pr.id from public.profiles pr
  where (pr.candidate_user_id = auth.uid()
         or exists (select 1 from public.family_links l where l.profile_id = pr.id and l.guardian_user_id = auth.uid()))
    and not exists (select 1 from public.family_links l where l.profile_id = pr.id and l.guardian_user_id <> auth.uid()
                      and l.status = 'active' and l.relationship <> 'other')
    and not (pr.candidate_user_id is not null and pr.candidate_user_id <> auth.uid());
$$;

-- Only signed-in users call RPCs.
revoke execute on all functions in schema public from public, anon;
grant execute on function
  public.my_profiles(), public.my_profile(uuid), public.create_account_and_profile(text, text, text, text, text),
  public.add_child_profile(text, text, text), public.update_profile_fields(uuid, jsonb),
  public.save_birth(uuid, jsonb, jsonb, boolean, text), public.set_profile_status(uuid, text, boolean), public.mark_active(),
  public.discover_profiles(uuid), public.get_match(uuid, uuid), public.profile_names(uuid[]),
  public.send_interest(uuid, uuid, text, text), public.respond_to_interest(uuid, uuid, boolean),
  public.contact_card(uuid, uuid), public.send_message(uuid, uuid, text),
  public.create_invite(uuid, text, text, text), public.find_invite_by_code(text), public.find_my_invite(),
  public.claim_own_profile(uuid, text), public.accept_family_invite(uuid, text, text, text, text),
  public.delete_my_account(), public.account_deletion_plan(),
  -- helpers used inside RLS policies
  public.is_member_of(uuid), public.is_family_of(uuid), public.can_decide_for(uuid), public.accepted_between(uuid, uuid),
  public.can_see_photos(uuid), public.shares_profile_with(uuid)
to authenticated;
