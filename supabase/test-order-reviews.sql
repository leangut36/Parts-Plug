begin;
create table public.test_order_reviews (
 order_id uuid primary key references public.marketplace_orders(id),
 rating integer not null check(rating between 1 and 5),
 body text not null check(char_length(btrim(body)) between 5 and 1000),
 created_at timestamptz not null default now()
);
alter table public.test_order_reviews enable row level security;
revoke all on public.test_order_reviews from public,anon,authenticated;
grant select on public.test_order_reviews to authenticated;
grant insert(order_id,rating,body) on public.test_order_reviews to authenticated;
create policy test_review_read on public.test_order_reviews for select to authenticated using(exists(select 1 from public.marketplace_orders o where o.id=order_id and auth.uid() in(o.buyer_id,o.seller_id) and o.test_mode));
create policy test_review_insert on public.test_order_reviews for insert to authenticated with check(exists(select 1 from public.marketplace_orders o where o.id=order_id and o.buyer_id=auth.uid() and o.status='delivered' and o.test_mode));
commit;
