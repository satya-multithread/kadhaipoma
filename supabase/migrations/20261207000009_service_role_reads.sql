-- The horoscope Edge Function reads birth details and porutham keys on the server with the service role, after it has
-- checked who is calling through their own RPCs (is_member_of, my_profiles, get_match, discover_profiles).
-- This project's default privileges give service_role no SELECT on new tables, so those reads failed with
-- "permission denied for table profiles". Grant only what the function reads. Clients (anon, authenticated) are
-- untouched: profiles stays RPC-only for them.
grant select on public.profiles, public.birth_details, public.horoscopes to service_role;
