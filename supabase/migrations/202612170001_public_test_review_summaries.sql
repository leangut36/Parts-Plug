-- Expose aggregate-only seller feedback for the demo marketplace.
-- Raw review rows remain private to the buyer and seller.
create or replace function public.public_test_order_review_summaries()
returns table (
  seller_id uuid,
  review_count bigint,
  average_rating numeric
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    o.seller_id,
    count(*)::bigint as review_count,
    round(avg(r.rating)::numeric, 2) as average_rating
  from public.test_order_reviews r
  join public.marketplace_orders o on o.id = r.order_id
  where o.test_mode is true
    and o.status = 'delivered'
  group by o.seller_id;
$$;

revoke all on function public.public_test_order_review_summaries() from public;
grant execute on function public.public_test_order_review_summaries() to anon, authenticated;
