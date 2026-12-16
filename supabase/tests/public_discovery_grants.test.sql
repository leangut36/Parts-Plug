-- Regression checks for anonymous access to public discovery tables.
do $$
begin
  if not has_table_privilege('anon', 'public.seller_profiles', 'select') then
    raise exception 'anon must be able to read public seller profiles';
  end if;
  if has_table_privilege('anon', 'public.seller_profiles', 'insert')
     or has_table_privilege('anon', 'public.seller_profiles', 'update')
     or has_table_privilege('anon', 'public.seller_profiles', 'delete') then
    raise exception 'anon must not write seller profiles';
  end if;
  if not has_table_privilege('anon', 'public.community_builds', 'select') then
    raise exception 'anon must be able to read public builds';
  end if;
  if has_table_privilege('anon', 'public.community_builds', 'insert')
     or has_table_privilege('anon', 'public.community_builds', 'update')
     or has_table_privilege('anon', 'public.community_builds', 'delete') then
    raise exception 'anon must not write community builds';
  end if;
end
$$;
