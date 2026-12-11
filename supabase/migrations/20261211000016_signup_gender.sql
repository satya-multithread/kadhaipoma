-- Gender can be corrected on the sign-up review ("Check the details", founder 2026-12-11), and only there:
-- while the caller is still in sign-up and before the profile has a horoscope (the chart and PDF carry gender).
-- After that it stays as set, as before (update_profile_fields still can't change it).

create or replace function public.set_signup_gender(p_id uuid, p_gender text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r public.profiles;
begin
  perform public.require_user();
  if p_gender not in ('female', 'male') then raise exception 'Pick male or female.'; end if;
  if not public.is_family_of(p_id) then raise exception 'You can’t edit this profile.'; end if;
  if coalesce((select onboarding_step from public.accounts where id = auth.uid()), 'done') = 'done' then
    raise exception 'Gender can be changed only during sign-up.';
  end if;
  if exists (select 1 from public.horoscopes where profile_id = p_id) then
    raise exception 'Gender can’t be changed once the horoscope is made.';
  end if;
  update public.profiles set gender = p_gender where id = p_id returning * into r;
  return public.own_profile_json(r);
end $$;

revoke execute on function public.set_signup_gender(uuid, text) from public, anon;
grant execute on function public.set_signup_gender(uuid, text) to authenticated;
