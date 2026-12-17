alter table public.test_order_disputes
  add column if not exists seller_responded_at timestamptz;

create index if not exists test_order_disputes_seller_response_idx
  on public.test_order_disputes (seller_responded_at)
  where seller_responded_at is not null;

create or replace function public.mark_test_dispute_seller_response()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.test_order_disputes d
     set status = case when d.status = 'open' then 'reviewing' else d.status end,
         seller_responded_at = coalesce(d.seller_responded_at, new.created_at, now())
    from public.marketplace_orders o
   where d.order_id = new.order_id
     and o.id = d.order_id
     and o.test_mode = true
     and o.seller_id = new.author_id
     and d.status in ('open', 'reviewing');
  return new;
end;
$$;

revoke all on function public.mark_test_dispute_seller_response() from public, anon, authenticated;

drop trigger if exists test_dispute_seller_response on public.test_dispute_notes;
create trigger test_dispute_seller_response
after insert on public.test_dispute_notes
for each row execute function public.mark_test_dispute_seller_response();

comment on column public.test_order_disputes.seller_responded_at is
  'First seller response timestamp for this test-mode dispute; populated by participant-note trigger.';
