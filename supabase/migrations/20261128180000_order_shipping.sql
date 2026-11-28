-- Orders are written by trusted payment processing. Browser callers can only
-- see their own orders and record tracking for orders they are selling.
create table public.marketplace_orders (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings (id),
  buyer_id uuid not null references auth.users (id),
  seller_id uuid not null references auth.users (id),
  item_title text not null check (length(item_title) between 1 and 80),
  item_subtotal_cents integer not null check (item_subtotal_cents > 0),
  status text not null default 'paid' check (status in ('paid', 'refunded')),
  created_at timestamptz not null default now(),
  check (buyer_id <> seller_id)
);
create index marketplace_orders_buyer_idx on public.marketplace_orders (buyer_id, created_at desc);
create index marketplace_orders_seller_idx on public.marketplace_orders (seller_id, created_at desc);

alter table public.marketplace_orders enable row level security;
revoke all on public.marketplace_orders from public, anon, authenticated;
grant select on public.marketplace_orders to authenticated;
grant select, insert, update on public.marketplace_orders to service_role;

create policy orders_participant_read on public.marketplace_orders
  for select to authenticated
  using ((select auth.uid()) in (buyer_id, seller_id));

create table public.order_shipments (
  order_id uuid primary key references public.marketplace_orders (id),
  carrier text not null check (carrier in ('USPS', 'UPS', 'FedEx', 'DHL')),
  tracking_number text not null check (tracking_number ~ '^[A-Z0-9]{8,40}$'),
  recorded_at timestamptz not null default now()
);

alter table public.order_shipments enable row level security;
revoke all on public.order_shipments from public, anon, authenticated;
grant select on public.order_shipments to authenticated;
grant insert (order_id, carrier, tracking_number) on public.order_shipments to authenticated;
grant update (carrier, tracking_number) on public.order_shipments to authenticated;

create policy shipments_participant_read on public.order_shipments
  for select to authenticated using (
    exists (select 1 from public.marketplace_orders o where o.id = order_id)
  );
create policy shipments_seller_insert on public.order_shipments
  for insert to authenticated with check (
    exists (select 1 from public.marketplace_orders o
      where o.id = order_id and o.seller_id = (select auth.uid()) and o.status = 'paid')
  );
create policy shipments_seller_update on public.order_shipments
  for update to authenticated using (
    exists (select 1 from public.marketplace_orders o
      where o.id = order_id and o.seller_id = (select auth.uid()) and o.status = 'paid')
  ) with check (
    exists (select 1 from public.marketplace_orders o
      where o.id = order_id and o.seller_id = (select auth.uid()) and o.status = 'paid')
  );
