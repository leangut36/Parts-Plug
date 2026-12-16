-- Keep public seller/build discovery readable while removing anonymous write grants.
-- RLS remains the row-level boundary; table grants are the privilege boundary.
revoke all privileges on table public.seller_profiles from anon;
grant select on table public.seller_profiles to anon;

revoke all privileges on table public.community_builds from anon;
grant select on table public.community_builds to anon;

-- Authenticated profile writes remain subject to profile_insert/profile_update RLS policies.
-- Authenticated build writes remain subject to community_publish/community_edit/community_remove.
