-- Private storage for horoscope PDFs (birth chart, full report, porutham report). Path: {profile_id}/{file}.pdf.
-- Only the horoscope Edge Function writes here (service role). People linked to the profile may read, through
-- short-lived signed links; nobody else can, and nothing is public.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('reports', 'reports', false, 10485760, array['application/pdf'])
on conflict (id) do nothing;

create policy "reports: members read" on storage.objects for select to authenticated
  using (bucket_id = 'reports' and public.is_member_of(((storage.foldername(name))[1])::uuid));
