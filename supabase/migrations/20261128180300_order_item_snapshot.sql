alter table public.marketplace_orders
  add column item_condition text check (length(item_condition) <= 120),
  add column item_fitment text check (length(item_fitment) <= 200),
  add column item_description text check (length(item_description) <= 12000);

-- Keep the evidence and parties fixed after the trusted order insert.
revoke update on public.marketplace_orders from service_role;
grant update (status) on public.marketplace_orders to service_role;
