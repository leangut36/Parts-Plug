-- Make buyer delivery confirmation atomic, order-scoped, and visible in the order timeline.
alter table public.marketplace_order_events
  drop constraint if exists marketplace_order_events_event_type_check;

alter table public.marketplace_order_events
  add constraint marketplace_order_events_event_type_check
  check (event_type = any (array[
    'order_created',
    'status_changed',
    'tracking_added',
    'tracking_updated',
    'delivery_confirmed'
  ]::text[]));

create or replace function private.confirm_test_delivery(p_order uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_order public.marketplace_orders;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  select *
    into v_order
    from public.marketplace_orders
   where id = p_order
   for update;

  if not found or v_order.buyer_id <> v_user_id
     or v_order.test_mode is distinct from true
     or v_order.status <> 'shipped' then
    raise exception 'Order unavailable for confirmation';
  end if;

  if not exists (
    select 1
      from public.marketplace_order_events e
     where e.order_id = p_order
       and e.event_type in ('tracking_added', 'tracking_updated')
       and e.to_status = 'shipped'
       and e.created_at <= now()
  ) then
    raise exception 'A recorded shipment is required before delivery confirmation';
  end if;

  update public.marketplace_orders
     set status = 'delivered'
   where id = p_order;

  insert into public.marketplace_order_events
    (order_id, actor_id, event_type, from_status, to_status, carrier, tracking_number)
  values
    (p_order, v_user_id, 'delivery_confirmed', 'shipped', 'delivered',
     v_order.carrier, v_order.tracking_number);
end;
$$;
