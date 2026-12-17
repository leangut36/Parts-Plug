-- Expose aggregate engagement without exposing individual liker identities.
drop policy if exists community_build_likes_read on public.community_build_likes;
create policy community_build_likes_read on public.community_build_likes
  for select to authenticated using (user_id = (select auth.uid()));

create or replace function public.community_build_like_counts(p_build_ids uuid[] default null)
returns table(build_id uuid, like_count bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select b.id, count(l.build_id)::bigint
  from public.community_builds b
  left join public.community_build_likes l on l.build_id = b.id
  where p_build_ids is null or b.id = any(p_build_ids)
  group by b.id;
$$;
revoke all on function public.community_build_like_counts(uuid[]) from public;
grant execute on function public.community_build_like_counts(uuid[]) to anon, authenticated;
