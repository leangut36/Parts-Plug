-- Require a completed order before a buyer can publish seller feedback.
-- This prevents unverified reviews and duplicate reputation entries.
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
  )
);

create unique index if not exists seller_reviews_one_per_buyer_listing
  on public.seller_reviews (listing_id, reviewer);
