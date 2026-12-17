create or replace function public.record_test_shipment(
  p_order_id uuid,
  p_carrier text,
  p_tracking_number text
)
returns public.marketplace_orders
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_carrier text := lower(trim(coalesce(p_carrier, '')));
  v_tracking text := upper(regexp_replace(trim(coalesce(p_tracking_number, '')), '[[:space:]-]', '', 'g'));
  v_order public.marketplace_orders;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if v_carrier not in ('ups', 'usps', 'fedex', 'dhl') then raise exception 'Unsupported carrier'; end if;
  if v_tracking !~ '^[A-Z0-9]{8,40}$' then raise exception 'Invalid tracking number'; end if;

  select * into v_order from public.marketplace_orders where id = p_order_id for update;
  if not found then raise exception 'Order not found'; end if;
  if v_order.seller_id <> v_user_id then raise exception 'Only the seller can record shipment'; end if;
  if v_order.test_mode is distinct from true then raise exception 'Only test-mode orders can be updated'; end if;
  if v_order.status <> 'paid' then raise exception 'Only paid orders can be dispatched'; end if;

  update public.marketplace_orders
    set status = 'shipped', carrier = v_carrier, tracking_number = v_tracking
    where id = p_order_id returning * into v_order;

  insert into public.marketplace_order_events
    (order_id, actor_id, event_type, from_status, to_status, carrier, tracking_number)
  values (p_order_id, v_user_id, 'tracking_added', 'paid', 'shipped', v_carrier, v_tracking);
  return v_order;
end;
$$;
revoke all on function public.record_test_shipment(uuid, text, text) from public, anon;
grant execute on function public.record_test_shipment(uuid, text, text) to authenticated;
