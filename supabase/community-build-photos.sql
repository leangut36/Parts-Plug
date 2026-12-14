-- Public community build photo galleries (maximum five photos per build).
alter table public.community_builds add column if not exists photo_paths text[] not null default '{}';
alter table public.community_builds drop constraint if exists community_builds_photo_paths_limit;
alter table public.community_builds add constraint community_builds_photo_paths_limit check (cardinality(photo_paths) <= 5);
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('community-build-photos','community-build-photos',true,8388608,array['image/jpeg','image/png','image/webp','image/avif'])
on conflict (id) do update set public=excluded.public,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists "Community build photos are publicly readable" on storage.objects;
create policy "Community build photos are publicly readable" on storage.objects for select using (bucket_id='community-build-photos');
drop policy if exists "Owners upload community build photos" on storage.objects;
create policy "Owners upload community build photos" on storage.objects for insert to authenticated with check (bucket_id='community-build-photos' and (storage.foldername(name))[1]=(select auth.uid())::text);
drop policy if exists "Owners delete community build photos" on storage.objects;
create policy "Owners delete community build photos" on storage.objects for delete to authenticated using (bucket_id='community-build-photos' and (storage.foldername(name))[1]=(select auth.uid())::text);
