insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('seller-avatars', 'seller-avatars', true, 2097152, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy "Seller avatars are publicly readable" on storage.objects for select to public
using (bucket_id = 'seller-avatars');

create policy "Owners upload seller avatars" on storage.objects for insert to authenticated
with check (bucket_id = 'seller-avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "Owners update seller avatars" on storage.objects for update to authenticated
using (bucket_id = 'seller-avatars' and (storage.foldername(name))[1] = (select auth.uid())::text)
with check (bucket_id = 'seller-avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "Owners delete seller avatars" on storage.objects for delete to authenticated
using (bucket_id = 'seller-avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
