-- Use the transactionally maintained counter for the existing public Builds engagement RPC.
create or replace function public.community_build_like_counts(p_build_ids uuid[] default null)
returns table(build_id uuid, like_count bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select b.id, b.likes_count
  from public.community_builds b
  where p_build_ids is null or b.id = any(p_build_ids);
$$;
