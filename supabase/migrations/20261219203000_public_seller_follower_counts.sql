-- Expose aggregate seller audience sizes without granting public access to
-- individual seller_follows rows or follower identities.
create or replace function public.public_seller_follower_counts(p_seller_ids uuid[])
returns table (seller_id uuid, follower_count bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if p_seller_ids is null or cardinality(p_seller_ids) > 100 then
    raise exception 'Provide between 1 and 100 seller IDs.';
  end if;

  return query
  select requested.seller_id, count(follows.follower)::bigint
  from (
    select distinct supplied.seller_id
    from unnest(p_seller_ids) as supplied(seller_id)
    where supplied.seller_id is not null
  ) as requested
  left join public.seller_follows as follows
    on follows.seller = requested.seller_id
  group by requested.seller_id;
end;
$$;

revoke all on function public.public_seller_follower_counts(uuid[]) from public;
grant execute on function public.public_seller_follower_counts(uuid[]) to anon, authenticated;
