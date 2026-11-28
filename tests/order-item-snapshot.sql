-- Run with the order migrations applied in a rolled-back transaction.
do $$
begin
  if has_column_privilege('authenticated', 'public.marketplace_orders', 'item_description', 'update')
    or has_column_privilege('service_role', 'public.marketplace_orders', 'item_description', 'update')
    or not has_column_privilege('service_role', 'public.marketplace_orders', 'status', 'update') then
    raise exception 'Unexpected order snapshot or status permissions';
  end if;
end
$$;
