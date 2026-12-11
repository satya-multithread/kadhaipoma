-- The chat-open Edge Function builds each family group on the server with the service role, after checking the
-- caller through their own RPCs (accepted_between, is_family_of). This project's default privileges give
-- service_role no SELECT on new tables, so its member lookup failed with "permission denied for table family_links".
-- Grant only the columns it reads. Clients (anon, authenticated) are untouched.
grant select (profile_id, guardian_user_id, relationship, relationship_label, status) on public.family_links to service_role;
grant select (id, full_name) on public.accounts to service_role;
