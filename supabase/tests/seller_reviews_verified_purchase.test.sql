-- Verified-purchase review policy regression checks.
do $$
declare
  policy_check text;
  unique_index boolean;
begin
  select with_check into policy_check
  from pg_policies
  where schemaname = 'public'
    and tablename = 'seller_reviews'
    and policyname = 'review_write'
    and cmd = 'INSERT';

  if policy_check is null
     or position('marketplace_orders' in policy_check) = 0
     or position('delivered' in policy_check) = 0
     or position('buyer_id' in policy_check) = 0
     or position('marketplace_order_events' in policy_check) = 0
     or position('delivery_confirmed' in policy_check) = 0
     or position('actor_id' in policy_check) = 0 then
    raise exception 'seller_reviews inserts must require the authenticated buyer''s buyer-confirmed delivery event';
  end if;

  select exists (
    select 1 from pg_indexes
    where schemaname = 'public'
      and tablename = 'seller_reviews'
      and indexname = 'seller_reviews_one_per_buyer_listing'
      and indexdef ilike 'CREATE UNIQUE INDEX%'
  ) into unique_index;

  if not unique_index then
    raise exception 'seller reviews must be unique per buyer and listing';
  end if;
end
$$;
