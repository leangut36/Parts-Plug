begin;
create table public.test_order_disputes (
 order_id uuid primary key references public.marketplace_orders(id),
 reason text not null check(reason in ('not_received','not_as_described','damaged','other')),
 details text not null check(char_length(trim(details)) between 10 and 2000),
 status text not null default 'open' check(status in ('open','reviewing','resolved','declined')),
 created_at timestamptz not null default now()
);
alter table public.test_order_disputes enable row level security;
revoke all on public.test_order_disputes from public,anon,authenticated;
grant select on public.test_order_disputes to authenticated;
grant insert(order_id,reason,details) on public.test_order_disputes to authenticated;
grant select,update on public.test_order_disputes to service_role;
create policy dispute_read on public.test_order_disputes for select to authenticated using(exists(select 1 from public.marketplace_orders o where o.id=order_id and auth.uid() in(o.buyer_id,o.seller_id) and o.test_mode));
create policy dispute_open on public.test_order_disputes for insert to authenticated with check(exists(select 1 from public.marketplace_orders o where o.id=order_id and o.buyer_id=auth.uid() and o.status in ('paid','shipped','delivered') and o.test_mode));
commit;