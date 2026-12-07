-- One-off data fix (founder, 2026-12-07): the old sign-up question "Are you looking as a bride or a groom?"
-- was read as "who are you looking for", so the founder's own test profile was saved as female.
-- The question now asks plain gender. This corrects that one profile only.
update public.profiles
   set gender = 'male'
 where gender = 'female'
   and (candidate_user_id in (select id from auth.users where lower(email) = 'sathiyaraj10987@gmail.com')
        or created_by in (select id from auth.users where lower(email) = 'sathiyaraj10987@gmail.com'));
