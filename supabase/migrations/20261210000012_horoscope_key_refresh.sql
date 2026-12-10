-- Let the server (service role) refresh stored porutham keys and own-chart positions after a horoscope engine
-- upgrade (scripts/refresh-porutham-keys.mjs). Only these columns; the app's own writes still go through RPCs.
grant update (porutham_key, chart, generated_at) on public.horoscopes to service_role;
