create table if not exists public.community_build_likes (
  build_id uuid not null references public.community_builds(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (build_id, user_id)
);
create index if not exists community_build_likes_build_idx on public.community_build_likes(build_id);
alter table public.community_build_likes enable row level security;
drop policy if exists community_build_likes_read on public.community_build_likes;
create policy community_build_likes_read on public.community_build_likes for select to anon, authenticated using (true);
drop policy if exists community_build_likes_insert on public.community_build_likes;
create policy community_build_likes_insert on public.community_build_likes for insert to authenticated
with check (user_id = (select auth.uid()) and exists (
  select 1 from public.community_builds b where b.id = build_id and b.owner <> (select auth.uid())
));
drop policy if exists community_build_likes_delete on public.community_build_likes;
create policy community_build_likes_delete on public.community_build_likes for delete to authenticated
using (user_id = (select auth.uid()));
grant select on public.community_build_likes to anon, authenticated;
grant insert, delete on public.community_build_likes to authenticated;