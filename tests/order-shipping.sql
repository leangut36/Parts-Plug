-- Run after the order_shipping migration inside a transaction.
insert into auth.users (id) values
  ('8bb86f5a-c5ba-4700-a2cc-000000000001'),
  ('8bb86f5a-c5ba-4700-a2cc-000000000002'),
  ('8bb86f5a-c5ba-4700-a2cc-000000000003');

set local request.jwt.claim.sub = '8bb86f5a-c5ba-4700-a2cc-000000000001';
insert into public.listings (id, user_id, title, price, brand, category, fitment, condition)
values ('8bb86f5a-c5ba-4700-a2cc-000000000010', '8bb86f5a-c5ba-4700-a2cc-000000000001',
  'Shipping test listing', 1, 'Honda', 'Engine', 'Civic', 'New');

insert into public.marketplace_orders (id, listing_id, seller_id, buyer_id, item_title, item_subtotal_cents)
values ('8bb86f5a-c5ba-4700-a2cc-000000000011', '8bb86f5a-c5ba-4700-a2cc-000000000010',
  '8bb86f5a-c5ba-4700-a2cc-000000000001', '8bb86f5a-c5ba-4700-a2cc-000000000002', 'Shipping test listing', 100);

set local role authenticated;
insert into public.order_shipments (order_id, carrier, tracking_number)
values ('8bb86f5a-c5ba-4700-a2cc-000000000011', 'UPS', 'TESTTRACKING');

set local request.jwt.claim.sub = '8bb86f5a-c5ba-4700-a2cc-000000000002';
do $$
begin
  if not exists (
    select 1 from public.order_shipments where order_id = '8bb86f5a-c5ba-4700-a2cc-000000000011'
  ) then
    raise exception 'Buyer could not read shipment';
  end if;
  update public.order_shipments set tracking_number = 'BUYEREDIT' where order_id = '8bb86f5a-c5ba-4700-a2cc-000000000011';
  if found then
    raise exception 'Buyer could edit tracking';
  end if;
end
$$;

set local request.jwt.claim.sub = '8bb86f5a-c5ba-4700-a2cc-000000000003';
do $$
begin
  if exists (select 1 from public.order_shipments where order_id = '8bb86f5a-c5ba-4700-a2cc-000000000011')
     or exists (select 1 from public.marketplace_orders where id = '8bb86f5a-c5ba-4700-a2cc-000000000011') then
    raise exception 'An unrelated account could read the order or shipment';
  end if;
  if has_table_privilege(current_user, 'public.marketplace_orders', 'insert') then
    raise exception 'Browser role could write paid orders';
  end if;
end
$$;
reset role;
