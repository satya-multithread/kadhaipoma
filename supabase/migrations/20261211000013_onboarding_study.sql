-- Onboarding from the competitor study (founder, 2026-12-11).
--   * Where the bride/groom lives: country (short list) and Indian state, beside the city.
--   * Work sector: adds Defence / Civil services and Student ('business' now covers self-employed too).
--   * "About" becomes a paragraph: up to 1000 characters (was 300).
--   * Interest chips like the study: Creative, Fun, Fitness, Other interests.
-- Family details (lives with family, family's town, financial status) live in the family_details jsonb already.

alter table public.profiles add column if not exists country text check (char_length(country) between 2 and 60);
alter table public.profiles add column if not exists state text check (char_length(state) between 2 and 60);

alter table public.profiles drop constraint if exists profiles_employment_type_check;
alter table public.profiles add constraint profiles_employment_type_check
  check (employment_type in ('private', 'government', 'defence', 'business', 'self_employed', 'not_working', 'student'));

alter table public.profiles drop constraint if exists profiles_about_check;
alter table public.profiles add constraint profiles_about_check check (char_length(about) <= 1000);

create or replace function public.own_profile_json(p public.profiles) returns jsonb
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
  )) || jsonb_build_object('dateOfBirth', p.date_of_birth, 'languagesKnown', to_jsonb(p.languages_known))
     || jsonb_strip_nulls(jsonb_build_object('country', p.country, 'state', p.state));
$$;
revoke execute on function public.own_profile_json(public.profiles) from public, anon, authenticated;

create or replace function public.update_profile_fields(p_id uuid, patch jsonb) returns jsonb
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
    country          = case when patch ? 'country' then nullif(trim(patch->>'country'), '') else country end,
    state            = case when patch ? 'state' then nullif(trim(patch->>'state'), '') else state end,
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

create or replace function public.match_card(o public.profiles, viewer uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_strip_nulls(jsonb_build_object(
    'id', o.id, 'name', o.full_name, 'age', public.age_from(o.date_of_birth), 'gender', o.gender,
    'heightCm', coalesce(o.height_cm, 165), 'city', coalesce(o.city, ''), 'country', o.country, 'state', o.state, 'religion', coalesce(o.religion, ''),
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

-- ───────────── Interest chips ─────────────

alter table public.interest_tags drop constraint if exists interest_tags_category_check;
alter table public.interest_tags add constraint interest_tags_category_check
  check (category in ('music_director', 'music_type', 'movie_type', 'hobby', 'sport_fitness', 'food', 'travel',
                      'creative', 'fun', 'lifestyle'));

insert into public.interest_tags (category, label) values
  ('creative', 'Writing'), ('creative', 'Cooking'), ('creative', 'Singing'), ('creative', 'Photography'),
  ('creative', 'Playing instruments'), ('creative', 'Painting'), ('creative', 'DIY crafts'), ('creative', 'Dancing'),
  ('creative', 'Kolam / Rangoli'), ('creative', 'Gardening'),
  ('fun', 'Movies'), ('fun', 'Music'), ('fun', 'Travelling'), ('fun', 'Reading'), ('fun', 'Sports'),
  ('fun', 'Social media'), ('fun', 'Gaming'), ('fun', 'Binge-watching'), ('fun', 'Biking'), ('fun', 'Shopping'),
  ('fun', 'Theatre and events'), ('fun', 'Stand-up comedy'), ('fun', 'Temple visits'),
  ('sport_fitness', 'Running'), ('sport_fitness', 'Cycling'), ('sport_fitness', 'Yoga and meditation'),
  ('sport_fitness', 'Walking'), ('sport_fitness', 'Working out'), ('sport_fitness', 'Trekking'),
  ('sport_fitness', 'Aerobics / Zumba'), ('sport_fitness', 'Swimming'), ('sport_fitness', 'Cricket'),
  ('sport_fitness', 'Badminton'),
  ('lifestyle', 'Pets'), ('lifestyle', 'Foodie'), ('lifestyle', 'Vegan'), ('lifestyle', 'News and politics'),
  ('lifestyle', 'Social service'), ('lifestyle', 'Entrepreneurship'), ('lifestyle', 'Home decor'),
  ('lifestyle', 'Investments'), ('lifestyle', 'Fashion and beauty'), ('lifestyle', 'Spirituality')
on conflict do nothing;
