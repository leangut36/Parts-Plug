create table public.order_disputes (
  order_id uuid primary key references public.marketplace_orders (id),
  reason text not null check (reason in ('item_not_received', 'not_as_described', 'other')),
  details text not null check (length(btrim(details)) between 1 and 2000),
  status text not null default 'submitted' check (status in ('submitted', 'in_review', 'resolved', 'declined')),
  created_at timestamptz not null default now()
);

alter table public.order_disputes enable row level security;
revoke all on public.order_disputes from public, anon, authenticated;
grant select on public.order_disputes to authenticated;
grant insert (order_id, reason, details) on public.order_disputes to authenticated;
grant select, update (status) on public.order_disputes to service_role;

create policy disputes_participant_read on public.order_disputes
  for select to authenticated using (
    exists (select 1 from public.marketplace_orders o where o.id = order_id)
  );
create policy disputes_buyer_insert on public.order_disputes
  for insert to authenticated with check (
    exists (select 1 from public.marketplace_orders o
      where o.id = order_id and o.buyer_id = (select auth.uid()) and o.status = 'paid')
  );
