-- Test-mode marketplace policy: sellers have 48 hours to post their first dispute response.
-- This is an informational response target only; it never auto-resolves or declines a case.
alter table public.test_order_disputes
  add column if not exists response_due_at timestamptz;

update public.test_order_disputes
set response_due_at = created_at + interval '48 hours'
where response_due_at is null
  and status in ('open', 'reviewing')
  and seller_responded_at is null;

create or replace function public.set_test_dispute_response_deadline()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.response_due_at is null then
    new.response_due_at := coalesce(new.created_at, now()) + interval '48 hours';
  end if;
  return new;
end;
$$;

revoke all on function public.set_test_dispute_response_deadline() from public, anon, authenticated;

drop trigger if exists set_test_dispute_response_deadline on public.test_order_disputes;
create trigger set_test_dispute_response_deadline
before insert on public.test_order_disputes
for each row execute function public.set_test_dispute_response_deadline();

comment on column public.test_order_disputes.response_due_at is
  'Test workflow only: seller first-response target, 48 hours after dispute creation. Informational; no automatic case outcome.';
