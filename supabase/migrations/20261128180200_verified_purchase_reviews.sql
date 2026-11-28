create table public.verified_purchase_reviews (
  order_id uuid primary key references public.marketplace_orders (id),
  seller_id uuid not null references auth.users (id),
  rating smallint not null check (rating between 1 and 5),
  body text not null check (length(btrim(body)) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index verified_reviews_seller_idx on public.verified_purchase_reviews (seller_id, created_at desc);

alter table public.verified_purchase_reviews enable row level security;
revoke all on public.verified_purchase_reviews from public, anon, authenticated;
grant select (seller_id, rating, body, created_at) on public.verified_purchase_reviews to anon, authenticated;
grant insert (order_id, seller_id, rating, body) on public.verified_purchase_reviews to authenticated;

create policy verified_reviews_public_read on public.verified_purchase_reviews
  for select to anon, authenticated using (true);
create policy verified_reviews_buyer_insert on public.verified_purchase_reviews
  for insert to authenticated with check (
    exists (select 1 from public.marketplace_orders o
      where o.id = order_id and o.buyer_id = (select auth.uid())
        and o.seller_id = verified_purchase_reviews.seller_id and o.status = 'paid')
  );
