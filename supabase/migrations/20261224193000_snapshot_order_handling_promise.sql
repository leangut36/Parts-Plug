-- Snapshot the seller's advertised handling promise when an order is created.
-- Later profile edits must not rewrite the buyer's original dispatch expectation.
alter table public.marketplace_orders
  add column if not exists promised_handling_days integer
  check (promised_handling_days between 1 and 14);

create or replace function private.snapshot_order_handling_promise()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.promised_handling_days is null then
    select greatest(1, least(14, coalesce(sp.handling_days, 3)))
      into new.promised_handling_days
      from public.seller_profiles sp
     where sp.user_id = new.seller_id;

    if new.promised_handling_days is null then
      new.promised_handling_days := 3;
    end if;
  end if;
  return new;
end;
$$;

revoke all on function private.snapshot_order_handling_promise() from public, anon, authenticated;
drop trigger if exists marketplace_order_handling_promise_snapshot on public.marketplace_orders;
create trigger marketplace_order_handling_promise_snapshot
before insert on public.marketplace_orders
for each row execute function private.snapshot_order_handling_promise();
