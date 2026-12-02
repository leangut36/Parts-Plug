begin;
create schema if not exists private;
grant usage on schema private to authenticated;
create or replace function private.ship_test_order(p_order uuid,p_carrier text,p_tracking text) returns void language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or p_carrier is null or p_carrier not in ('UPS','USPS','FedEx','DHL') or p_tracking is null or p_tracking !~ '^[A-Za-z0-9]{8,40}$' then raise exception 'Invalid shipment'; end if;
 update public.marketplace_orders set carrier=p_carrier,tracking_number=p_tracking,status='shipped' where id=p_order and seller_id=auth.uid() and test_mode is true and status='paid';
 if not found then raise exception 'Order unavailable for shipment'; end if;
end; $$;
revoke all on function private.ship_test_order(uuid,text,text) from public,anon,authenticated;
grant execute on function private.ship_test_order(uuid,text,text) to authenticated;
create or replace function public.ship_test_order(p_order uuid,p_carrier text,p_tracking text) returns void language sql security invoker set search_path='' as $$ select private.ship_test_order(p_order,p_carrier,p_tracking); $$;
revoke all on function public.ship_test_order(uuid,text,text) from public,anon,authenticated;
grant execute on function public.ship_test_order(uuid,text,text) to authenticated;
commit;