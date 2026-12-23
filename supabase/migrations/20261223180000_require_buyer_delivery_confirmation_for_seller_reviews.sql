-- A delivered status alone is not proof that the buyer received the order.
-- Require the atomic, buyer-authored delivery_confirmed audit event before a
-- seller review can be inserted. This matches private.confirm_test_delivery().
drop policy if exists review_write on public.seller_reviews;

create policy review_write
on public.seller_reviews
for insert
to authenticated
with check (
  reviewer = (select auth.uid())
  and exists (
    select 1
    from public.marketplace_orders o
    join public.listings l on l.id = o.listing_id
    where o.listing_id = seller_reviews.listing_id
      and o.buyer_id = (select auth.uid())
      and o.seller_id = l.user_id
      and l.user_id <> (select auth.uid())
      and o.status = 'delivered'
      and exists (
        select 1
        from public.marketplace_order_events e
        where e.order_id = o.id
          and e.actor_id = (select auth.uid())
          and e.event_type = 'delivery_confirmed'
          and e.from_status = 'shipped'
          and e.to_status = 'delivered'
      )
  )
);
