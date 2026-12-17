create table if not exists public.listing_conversation_reads (
  user_id uuid not null references auth.users(id) on delete cascade,
  listing_id uuid not null references public.listings(id) on delete cascade,
  buyer uuid not null references auth.users(id) on delete cascade,
  last_read_at timestamptz not null default now(),
  primary key (user_id, listing_id, buyer),
  constraint listing_conversation_reads_buyer_not_seller check (user_id <> buyer)
);

alter table public.listing_conversation_reads enable row level security;

create policy "conversation_reads_select_own"
on public.listing_conversation_reads for select to authenticated
using (user_id = (select auth.uid()));

create policy "conversation_reads_insert_participant"
on public.listing_conversation_reads for insert to authenticated
with check (
  user_id = (select auth.uid())
  and exists (
    select 1 from public.listings l
    where l.id = listing_id
      and l.user_id <> buyer
      and (buyer = (select auth.uid()) or l.user_id = (select auth.uid()))
  )
);

create policy "conversation_reads_update_own_participant"
on public.listing_conversation_reads for update to authenticated
using (user_id = (select auth.uid()))
with check (
  user_id = (select auth.uid())
  and exists (
    select 1 from public.listings l
    where l.id = listing_id
      and l.user_id <> buyer
      and (buyer = (select auth.uid()) or l.user_id = (select auth.uid()))
  )
);

grant select, insert, update on public.listing_conversation_reads to authenticated;
