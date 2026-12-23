-- Aggregate-only distribution of verified delivered test purchases.
-- Never returns review body text or buyer identifiers.
create or replace function public.public_test_order_review_rating_distribution()
returns table (seller_id uuid, rating integer, review_count bigint)
language sql
stable
security definer
set search_path = ''
as $function$
  select o.seller_id, r.rating, count(*)::bigint
  from public.test_order_reviews r
  join public.marketplace_orders o on o.id = r.order_id
  where o.test_mode is true and o.status = 'delivered'
  group by o.seller_id, r.rating;
$function$;

revoke all on function public.public_test_order_review_rating_distribution() from public;
grant execute on function public.public_test_order_review_rating_distribution() to anon, authenticated;
