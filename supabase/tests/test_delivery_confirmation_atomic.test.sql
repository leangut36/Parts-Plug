-- Regression checks for atomic, buyer-authorized test delivery confirmation.
do $$
declare
  v_definition text;
  v_constraint text;
  v_security_definer boolean;
  v_search_path text[];
  v_wrapper_result text;
begin
  select pg_get_functiondef('private.confirm_test_delivery(uuid)'::regprocedure),
         p.prosecdef,
         p.proconfig
    into v_definition, v_security_definer, v_search_path
    from pg_proc p
   where p.oid = 'private.confirm_test_delivery(uuid)'::regprocedure;

  if v_definition is null
     or position('for update' in lower(v_definition)) = 0
     or position('buyer_id' in lower(v_definition)) = 0
     or position('test_mode' in lower(v_definition)) = 0
     or position('tracking_added' in lower(v_definition)) = 0
     or position('delivery_confirmed' in lower(v_definition)) = 0 then
    raise exception 'Delivery confirmation must lock and validate the buyer''s shipped test order and append a delivery event';
  end if;

  if v_security_definer is distinct from true
     or not coalesce(v_search_path @> array['search_path=""'], false) then
    raise exception 'Private delivery confirmation must be SECURITY DEFINER with an empty search_path';
  end if;

  select pg_get_constraintdef(oid)
    into v_constraint
    from pg_constraint
   where conrelid = 'public.marketplace_order_events'::regclass
     and conname = 'marketplace_order_events_event_type_check';

  if v_constraint is null or position('delivery_confirmed' in v_constraint) = 0 then
    raise exception 'Order event constraint must allow delivery_confirmed';
  end if;

  select pg_get_function_result('public.confirm_test_delivery(uuid)'::regprocedure)
    into v_wrapper_result;

  if v_wrapper_result <> 'void' then
    raise exception 'Public delivery confirmation wrapper contract must remain unchanged';
  end if;
end
$$;
