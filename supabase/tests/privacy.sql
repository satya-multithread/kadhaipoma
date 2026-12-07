-- Privacy checks: run as different signed-in people and prove what each may NOT see or do.
-- Runs in a transaction and rolls back. Usage (local stack): psql "$DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/privacy.sql
\set QUIET on
\pset tuples_only on
\o /dev/null
begin;

create temp table ids (k text primary key, v uuid);
grant all on ids to authenticated;
insert into ids values
  ('meena', gen_random_uuid()), ('lakshmi', gen_random_uuid()), ('karthik', gen_random_uuid()),
  ('ramesh', gen_random_uuid()), ('friend', gen_random_uuid()), ('stranger', gen_random_uuid());
insert into auth.users (id, email) select v, k || '@test.app' from ids;

create function pg_temp.as_user(who text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', (select v::text from ids where k = who), true);
  perform set_config('role', 'authenticated', true);
end $$;
create function pg_temp.as_admin() returns void language plpgsql as $$
begin perform set_config('role', 'postgres', true); end $$;
create function pg_temp.id(who text) returns uuid language sql as $$ select v from ids where k = who $$;
create function pg_temp.pid(who text) returns uuid language sql as $$ select (v)::uuid from ids where k = 'p_' || who $$;
create function pg_temp.expect_error(sql text, label text) returns void language plpgsql as $$
begin
  execute sql;
  raise exception 'FAIL (no error): %', label;
exception when others then
  if sqlerrm like 'FAIL (no error)%' then raise; end if;
  raise notice 'ok: % (%)', label, sqlerrm;
end $$;
create function pg_temp.check(cond boolean, label text) returns void language plpgsql as $$
begin
  if not cond then raise exception 'FAIL: %', label; end if;
  raise notice 'ok: %', label;
end $$;

-- Meena (bride, own profile), Lakshmi her mother, Karthik (groom), Ramesh runs Divya's profile alone,
-- a friend of Meena's family (well-wisher), and a stranger with an account.
select pg_temp.as_user('meena');
insert into ids select 'p_meena', (public.create_account_and_profile('self', 'Meena Sundaram', 'female')->>'id')::uuid;
select public.update_profile_fields(pg_temp.pid('meena'), '{"maritalStatus":"never_married","religion":"Hindu","partnerReligion":"any",
  "motherTongue":"Tamil","languagesKnown":["Tamil","English"],"city":"Chennai","education":"B.E.","employmentType":"private",
  "heightCm":160,"diet":"vegetarian","partnerPrefs":{"ageMin":25,"ageMax":34,"mustHave":["age"]},
  "income":{"period":"monthly","range":"₹1–2 lakh"}}');
select public.save_birth(pg_temp.pid('meena'), '{"birthDate":"1998-03-14","birthTime":"06:30","birthPlace":"Salem","birthLatitude":11.6,"birthLongitude":78.1,"birthTimezone":"Asia/Kolkata"}',
  '{"rasi":"Rishabam","nakshatra":"Rohini","pada":2,"lagna":"Simmam","source":"engine","poruthamKey":{"nak":3,"rasi":1}}', true, 'horoscope');
insert into public.profile_contacts values (pg_temp.pid('meena'), 'Lakshmi Sundaram', 'mother', '9840054321', null);
insert into public.profile_photos (profile_id, full_path, thumb_path, width, height)
  values (pg_temp.pid('meena'), pg_temp.pid('meena') || '/a.jpg', pg_temp.pid('meena') || '/a_thumb.jpg', 1280, 1600);
select pg_temp.as_admin();
insert into storage.objects (bucket_id, name) values ('profile-photos', pg_temp.pid('meena') || '/a.jpg');

select pg_temp.as_user('karthik');
insert into ids select 'p_karthik', (public.create_account_and_profile('self', 'Karthik Subramanian', 'male')->>'id')::uuid;
select public.update_profile_fields(pg_temp.pid('karthik'), '{"maritalStatus":"never_married","religion":"Hindu","partnerReligion":"any",
  "motherTongue":"Tamil","languagesKnown":["Tamil"],"city":"Chennai","education":"MBA","employmentType":"private","heightCm":175,"diet":"vegetarian"}');
select public.save_birth(pg_temp.pid('karthik'), '{"birthDate":"1995-07-01"}', null, false, 'done');

select pg_temp.as_user('ramesh');
insert into ids select 'p_divya', (public.create_account_and_profile('daughter', 'Divya Ramesh', 'female', 'Ramesh Krishnan', 'father')->>'id')::uuid;
select public.save_birth(pg_temp.pid('divya'), '{"birthDate":"1997-01-20"}', null, false, 'done');

-- Lakshmi and the friend join Meena's profile with codes.
select pg_temp.as_user('meena');
insert into ids select 'inv_mother', (public.create_invite(pg_temp.pid('meena'), 'mother', 'code')).id;
insert into ids select 'inv_friend', (public.create_invite(pg_temp.pid('meena'), 'friend', 'code')).id;
select pg_temp.as_user('lakshmi');
select public.accept_family_invite((select v from ids where k = 'inv_mother'), 'Lakshmi Sundaram', 'mother', 'Mother',
  'Meena is caring, loves music and is close to her family.');
select pg_temp.as_user('friend');
select public.accept_family_invite((select v from ids where k = 'inv_friend'), 'Priya', 'other', 'Friend',
  'Meena has been my closest friend since school days.');
select pg_temp.as_user('stranger');
select public.create_account_and_profile('self', 'Stranger Person', 'male');

-- ── Checks ──
select pg_temp.as_user('stranger');
select pg_temp.expect_error('select * from public.profiles', 'profiles table is closed to the app');
select pg_temp.check((select count(*) from public.birth_details) = 0, 'a stranger can’t read birth details');
select pg_temp.check((select count(*) from public.horoscopes) = 0, 'a stranger can’t read horoscopes or porutham keys');
select pg_temp.check((select count(*) from public.profile_contacts) = 0, 'a stranger can’t read contacts');
select pg_temp.check((select count(*) from public.profile_private) = 0, 'a stranger can’t read income');
select pg_temp.check((select count(*) from public.profile_photos) = 0, 'a stranger can’t list photos (visibility: after acceptance)');
select pg_temp.check((select count(*) from storage.objects) = 0, 'a stranger can’t fetch photo files');
select pg_temp.check(public.contact_card(pg_temp.pid('karthik'), pg_temp.pid('meena')) is null, 'a stranger can’t ask for a contact card as someone else');
select pg_temp.expect_error(format('select public.my_profile(%L)', pg_temp.pid('meena')), 'a stranger can’t open Meena’s own profile view');
select pg_temp.expect_error(format('select public.update_profile_fields(%L, ''{"about":"hacked about text here"}'')', pg_temp.pid('meena')), 'a stranger can’t edit');

select pg_temp.as_user('karthik');
select pg_temp.check((select count(*) from public.discover_profiles(pg_temp.pid('karthik')) d where d->>'id' = pg_temp.pid('meena')::text) = 1, 'Karthik sees Meena in his feed');
select pg_temp.check((select d from public.discover_profiles(pg_temp.pid('karthik')) d where d->>'id' = pg_temp.pid('meena')::text) ? 'partnerPrefs' = false, 'the feed never carries partner preferences');
select pg_temp.check((select d->'photos' from public.discover_profiles(pg_temp.pid('karthik')) d where d->>'id' = pg_temp.pid('meena')::text) = '[]', 'photos stay hidden before acceptance');
select pg_temp.check((select d->>'rasi' from public.discover_profiles(pg_temp.pid('karthik')) d where d->>'id' = pg_temp.pid('meena')::text) = 'Rishabam', 'rasi is shared when horoscope matching is on');
select pg_temp.check((public.contact_card(pg_temp.pid('karthik'), pg_temp.pid('meena'))->>'phoneText') = '+91 ***** ***21', 'contact is masked before acceptance');
select pg_temp.check((select count(*) from public.discover_profiles(pg_temp.pid('karthik')) d where d->>'gender' = 'male') = 0, 'feed shows only the opposite gender');
select pg_temp.expect_error(format('select public.send_interest(%L, %L, %L, %L)', pg_temp.pid('karthik'), pg_temp.pid('meena'), 'Similar family background and values', 'too short'), 'the note must be at least 25 characters');
select public.send_interest(pg_temp.pid('karthik'), pg_temp.pid('meena'), 'Similar family background and values', 'We liked how Meena’s family describes her.');
select pg_temp.expect_error(format('insert into public.interests (from_profile_id, to_profile_id, reason) values (%L, %L, %L)', pg_temp.pid('karthik'), pg_temp.pid('divya'), 'x'), 'interests can’t be inserted directly');

-- Meena's mother can't answer: Meena is on the app. The friend can't either.
select pg_temp.as_user('lakshmi');
select pg_temp.expect_error(format('select public.respond_to_interest(%L, (select id from public.interests limit 1), true)', pg_temp.pid('meena')), 'a guardian can’t decide when the bride is on the app');
select pg_temp.check((select count(*) from public.birth_details) = 1, 'Lakshmi (family) reads Meena’s birth details');
select pg_temp.as_user('friend');
select pg_temp.expect_error(format('select public.respond_to_interest(%L, (select id from public.interests limit 1), true)', pg_temp.pid('meena')), 'a well-wisher can’t answer invites');
select pg_temp.expect_error(format('select public.update_profile_fields(%L, ''{"about":"Friend edits the about text"}'')', pg_temp.pid('meena')), 'a well-wisher can’t edit the profile');
select pg_temp.check((select count(*) from public.profile_contacts) = 0, 'a well-wisher can’t read the contact details');

select pg_temp.as_user('meena');
select public.respond_to_interest(pg_temp.pid('meena'), (select id from public.interests limit 1), true);

select pg_temp.as_user('karthik');
select pg_temp.check((public.contact_card(pg_temp.pid('karthik'), pg_temp.pid('meena'))->>'revealed')::boolean, 'contact opens after acceptance');
select pg_temp.check((select count(*) from public.profile_photos) = 1, 'photos open after acceptance');
select pg_temp.check((select count(*) from storage.objects) = 1, 'photo files open after acceptance');
select pg_temp.check((select count(*) from public.birth_details) = 0, 'birth details stay closed even after acceptance');
select public.send_message(pg_temp.pid('karthik'), pg_temp.pid('meena'), 'Vanakkam! Shall our parents talk this weekend?');

select pg_temp.as_user('friend');
select pg_temp.check((select count(*) from public.conversation_messages) = 0, 'a well-wisher can’t read the conversation');
select pg_temp.expect_error(format('select public.send_message(%L, %L, %L)', pg_temp.pid('meena'), pg_temp.pid('karthik'), 'hello'), 'a well-wisher can’t write in it');

select pg_temp.as_user('stranger');
select pg_temp.check((select count(*) from public.conversation_messages) = 0, 'a stranger can’t read the conversation');
select pg_temp.check((select count(*) from public.interests) = 0, 'a stranger can’t see invites between other families');
select pg_temp.check((select count(*) from public.profile_photos) = 0, 'a stranger still can’t see the photos');

-- Ramesh runs Divya's profile alone, so he decides for her.
select pg_temp.as_user('ramesh');
select pg_temp.check(public.can_decide_for(pg_temp.pid('divya')), 'a parent decides when the daughter isn’t on the app');

-- Karthik deletes his account: his profile (nobody else runs it) and his messages' authorship go with it.
select pg_temp.as_user('karthik');
select pg_temp.check((select count(*) from public.account_deletion_plan()) = 1, 'Karthik’s own profile is in his deletion plan');
select public.delete_my_account();
select pg_temp.as_admin();
select pg_temp.check(not exists (select 1 from public.profiles where id = pg_temp.pid('karthik')), 'deleting the account removes his profile');
select pg_temp.check(not exists (select 1 from auth.users where id = pg_temp.id('karthik')), 'and his sign-in');

-- Lakshmi leaves: Meena's profile stays, because Meena runs it.
select pg_temp.as_user('lakshmi');
select pg_temp.check((select count(*) from public.account_deletion_plan()) = 0, 'a parent leaving doesn’t delete the bride’s profile');
select public.delete_my_account();
select pg_temp.as_admin();
select pg_temp.check(exists (select 1 from public.profiles where id = pg_temp.pid('meena')), 'Meena’s profile stays');

rollback;
