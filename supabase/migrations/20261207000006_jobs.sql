-- Daily "still looking?" check (services/statusCheck.ts rules), 03:30 IST. Skipped where pg_cron isn't available.
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron with schema pg_catalog;
    perform cron.schedule('still-looking-check', '0 22 * * *', 'select public.run_status_check()');
  end if;
end $$;
