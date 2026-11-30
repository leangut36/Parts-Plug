-- Test-only order foundation. No client can create or modify purchase records.
begin;
create table public.marketplace_orders (
 id uuid primary key default gen_random_uuid(),
 listing_id uuid not null references public.listings(id),
 buyer_id uuid not null references auth.users(id),
 seller_id uuid not null references auth.users(id),
 amount_cents integer not null check (amount_cents > 0),
 currency text not null default 'USD' check (currency = 'USD'),
 status text not null default 'pending' check (status in ('pending','paid','shipped','delivered','cancelled','refunded')),
 test_mode boolean not null default true check (test_mode),
 carrier text check (carrier in ('UPS','USPS','FedEx','DHL')),
 tracking_number text check (tracking_number ~ '^[A-Za-z0-9]{8,40}$'),
 created_at timestamptz not null default now(),
 check (buyer_id <> seller_id),
 check ((carrier is null) = (tracking_number is null))
);
alter table public.marketplace_orders enable row level security;
revoke all on public.marketplace_orders from public, anon, authenticated;
grant select on public.marketplace_orders to authenticated;
grant select, insert, update on public.marketplace_orders to service_role;
create policy order_participants_read on public.marketplace_orders for select to authenticated using ((select auth.uid()) in (buyer_id,seller_id));
create index marketplace_orders_buyer_idx on public.marketplace_orders(buyer_id,created_at desc);
create index marketplace_orders_seller_idx on public.marketplace_orders(seller_id,created_at desc);
commit;
