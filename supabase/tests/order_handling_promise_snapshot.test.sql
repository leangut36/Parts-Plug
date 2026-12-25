-- Ensure order-time dispatch promises are captured once and cannot drift with profile edits.
do $$
declare
  v_column_type text;
  v_trigger_definition text;
  v_function_definition text;
  v_security_definer boolean;
  v_config text[];
begin
  select data_type into v_column_type
    from information_schema.columns
   where table_schema = 'public'
     and table_name = 'marketplace_orders'
     and column_name = 'promised_handling_days';
  if v_column_type <> 'integer' then
    raise exception 'marketplace_orders.promised_handling_days must be an integer';
  end if;

  select pg_get_triggerdef(t.oid) into v_trigger_definition
    from pg_trigger t
    join pg_class c on c.oid = t.tgrelid
    join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public'
     and c.relname = 'marketplace_orders'
     and t.tgname = 'marketplace_order_handling_promise_snapshot'
     and not t.tgisinternal;
  if v_trigger_definition is null
     or position('BEFORE INSERT' in upper(v_trigger_definition)) = 0 then
    raise exception 'Handling promise must be snapshotted before order insert';
  end if;

  select pg_get_functiondef(p.oid), p.prosecdef, p.proconfig
    into v_function_definition, v_security_definer, v_config
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'private'
     and p.proname = 'snapshot_order_handling_promise';
  if v_function_definition is null
     or position('seller_profiles' in v_function_definition) = 0
     or v_security_definer is distinct from true
     or not coalesce(v_config @> array['search_path=""'], false) then
    raise exception 'Snapshot trigger function must safely read seller handling preferences with a pinned empty search_path';
  end if;
end
$$;
