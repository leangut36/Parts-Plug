begin;
alter table public.test_order_disputes add column resolution_note text check(char_length(trim(resolution_note)) between 10 and 2000), add column resolved_at timestamptz;
create function public.resolve_test_dispute(p_order uuid,p_status text,p_note text) returns void language plpgsql security invoker set search_path='' as $$
begin
 if p_status is null or p_status not in ('resolved','declined') or p_note is null or char_length(trim(p_note)) not between 10 and 2000 then raise exception 'Invalid resolution'; end if;
 update public.test_order_disputes d set status=p_status,resolution_note=trim(p_note),resolved_at=now() where d.order_id=p_order and d.status in ('open','reviewing') and exists(select 1 from public.marketplace_orders o where o.id=d.order_id and o.test_mode);
 if not found then raise exception 'No open test dispute'; end if;
end; $$;
revoke all on function public.resolve_test_dispute(uuid,text,text) from public,anon,authenticated;
grant execute on function public.resolve_test_dispute(uuid,text,text) to service_role;
commit;