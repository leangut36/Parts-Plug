-- Run after order-shipping.sql in the same rolled-back transaction.
set local role authenticated;
set local request.jwt.claim.sub = '8bb86f5a-c5ba-4700-a2cc-000000000002';
insert into public.order_disputes (order_id, reason, details)
values ('8bb86f5a-c5ba-4700-a2cc-000000000011', 'not_as_described', 'Wrong part arrived');

do $$
begin
  if has_table_privilege(current_user, 'public.order_disputes', 'update')
    or has_column_privilege(current_user, 'public.order_disputes', 'status', 'insert') then
    raise exception 'Browser could set dispute outcome';
  end if;
end
$$;

set local request.jwt.claim.sub = '8bb86f5a-c5ba-4700-a2cc-000000000001';
do $$
begin
  if not exists (select 1 from public.order_disputes where order_id = '8bb86f5a-c5ba-4700-a2cc-000000000011') then
    raise exception 'Seller could not see the buyer dispute';
  end if;
end
$$;

set local request.jwt.claim.sub = '8bb86f5a-c5ba-4700-a2cc-000000000003';
do $$
begin
  if exists (select 1 from public.order_disputes where order_id = '8bb86f5a-c5ba-4700-a2cc-000000000011') then
    raise exception 'Unrelated account could see the dispute';
  end if;
end
$$;
reset role;
