-- Run after order-shipping.sql in the same rolled-back transaction.
set local role authenticated;
set local request.jwt.claim.sub = '8bb86f5a-c5ba-4700-a2cc-000000000002';
insert into public.verified_purchase_reviews (order_id, seller_id, rating, body)
values ('8bb86f5a-c5ba-4700-a2cc-000000000011', '8bb86f5a-c5ba-4700-a2cc-000000000001', 4, 'Verified test review');

do $$
begin
  begin
    insert into public.verified_purchase_reviews (order_id, seller_id, rating, body)
    values ('8bb86f5a-c5ba-4700-a2cc-000000000011', '8bb86f5a-c5ba-4700-a2cc-000000000001', 4, 'Duplicate review');
    raise exception 'Duplicate review accepted';
  exception when unique_violation then null;
  end;
end
$$;

set local request.jwt.claim.sub = '8bb86f5a-c5ba-4700-a2cc-000000000003';
do $$
begin
  begin
    insert into public.verified_purchase_reviews (order_id, seller_id, rating, body)
    values ('8bb86f5a-c5ba-4700-a2cc-000000000011', '8bb86f5a-c5ba-4700-a2cc-000000000001', 4, 'Unverified reviewer');
    raise exception 'Unverified reviewer accepted';
  exception when insufficient_privilege then null;
  end;
end
$$;

set local role anon;
do $$
begin
  if not exists (select 1 from public.verified_purchase_reviews where rating = 4 and body = 'Verified test review') then
    raise exception 'Visitor could not read the published review';
  end if;
  if has_column_privilege(current_user, 'public.verified_purchase_reviews', 'order_id', 'select') then
    raise exception 'Visitor could read the private order reference';
  end if;
end
$$;
reset role;
