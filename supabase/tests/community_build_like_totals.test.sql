-- Catalog-level regression checks for public build like totals.
do $$
declare
  v_column boolean;
  v_constraint boolean;
  v_trigger boolean;
  v_function boolean;
  v_secure boolean;
  v_rpc_definition text;
begin
  select exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'community_builds'
      and column_name = 'likes_count' and data_type = 'bigint'
      and is_nullable = 'NO'
  ) into v_column;
  if not v_column then raise exception 'community_builds.likes_count is missing or nullable'; end if;

  select exists (
    select 1 from pg_constraint
    where conrelid = 'public.community_builds'::regclass
      and conname = 'community_builds_likes_count_nonnegative'
  ) into v_constraint;
  if not v_constraint then raise exception 'nonnegative likes constraint is missing'; end if;

  select exists (
    select 1 from pg_trigger
    where tgrelid = 'public.community_build_likes'::regclass
      and tgname = 'community_build_likes_count_after_change'
      and not tgisinternal
  ) into v_trigger;
  if not v_trigger then raise exception 'like counter trigger is missing'; end if;

  select exists (
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'private' and p.proname = 'sync_community_build_likes_count'
  ) into v_function;
  if not v_function then raise exception 'private counter function is missing'; end if;

  select p.prosecdef and p.proconfig @> array['search_path=""']
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'private' and p.proname = 'sync_community_build_likes_count'
  into v_secure;
  if not coalesce(v_secure, false) then raise exception 'counter function security configuration is unsafe'; end if;

  if has_function_privilege('anon', 'private.sync_community_build_likes_count()', 'EXECUTE')
     or has_function_privilege('authenticated', 'private.sync_community_build_likes_count()', 'EXECUTE') then
    raise exception 'client roles must not execute the trigger function';
  end if;
  select pg_get_functiondef('public.community_build_like_counts(uuid[])'::regprocedure)
    into v_rpc_definition;
  if position('b.likes_count' in v_rpc_definition) = 0 then
    raise exception 'public like-count RPC does not use the cached counter';
  end if;
  if position('community_build_likes' in v_rpc_definition) > 0 then
    raise exception 'public like-count RPC still scans the likes table';
  end if;
end;
$$;
