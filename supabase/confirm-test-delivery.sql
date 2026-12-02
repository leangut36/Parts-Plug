begin;
create or replace function private.confirm_test_delivery(p_order uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 update public.marketplace_orders set status='delivered' where id=p_order and buyer_id=auth.uid() and test_mode is true and status='shipped';
 if not found then raise exception 'Order unavailable for confirmation'; end if;
end; $$;
revoke all on function private.confirm_test_delivery(uuid) from public,anon,authenticated;
grant execute on function private.confirm_test_delivery(uuid) to authenticated;
create or replace function public.confirm_test_delivery(p_order uuid) returns void language sql security invoker set search_path='' as $$ select private.confirm_test_delivery(p_order); $$;
revoke all on function public.confirm_test_delivery(uuid) from public,anon,authenticated;
grant execute on function public.confirm_test_delivery(uuid) to authenticated;
commit;