begin;
create table public.test_dispute_notes (
 id uuid primary key default gen_random_uuid(),
 order_id uuid not null references public.test_order_disputes(order_id),
 author_id uuid not null default auth.uid(),
 body text not null check(char_length(trim(body)) between 10 and 2000),
 created_at timestamptz not null default now()
);
create index test_dispute_notes_order_idx on public.test_dispute_notes(order_id,created_at);
alter table public.test_dispute_notes enable row level security;
revoke all on public.test_dispute_notes from public,anon,authenticated;
grant select on public.test_dispute_notes to authenticated;
grant insert(order_id,body) on public.test_dispute_notes to authenticated;
create policy notes_read on public.test_dispute_notes for select to authenticated using(exists(select 1 from public.test_order_disputes d where d.order_id=test_dispute_notes.order_id));
create policy notes_add on public.test_dispute_notes for insert to authenticated with check(author_id=auth.uid() and exists(select 1 from public.test_order_disputes d where d.order_id=test_dispute_notes.order_id and d.status in ('open','reviewing')));
commit;