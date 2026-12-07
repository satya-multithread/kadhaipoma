-- Private photo storage. Paths: {profile_id}/{photo_id}.jpg and {profile_id}/{photo_id}_thumb.jpg.
-- The app gets short-lived signed links, and only for photos the same rule as profile_photos allows.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('profile-photos', 'profile-photos', false, 5242880, array['image/jpeg'])
on conflict (id) do nothing;

create policy "photos: read per visibility" on storage.objects for select to authenticated
  using (bucket_id = 'profile-photos' and public.can_see_photos(((storage.foldername(name))[1])::uuid));
create policy "photos: family uploads" on storage.objects for insert to authenticated
  with check (bucket_id = 'profile-photos' and public.is_family_of(((storage.foldername(name))[1])::uuid));
create policy "photos: family deletes" on storage.objects for delete to authenticated
  using (bucket_id = 'profile-photos' and public.is_family_of(((storage.foldername(name))[1])::uuid));
