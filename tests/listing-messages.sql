-- Run as a database administrator. Fixtures are rolled back.
begin;

insert into auth.users (id) values
  ('8bb86f5a-c5ba-4700-a2cc-000000000001'),
  ('8bb86f5a-c5ba-4700-a2cc-000000000002'),
  ('8bb86f5a-c5ba-4700-a2cc-000000000003');

set local request.jwt.claim.sub = '8bb86f5a-c5ba-4700-a2cc-000000000001';
insert into public.listings (id, user_id, title, price, brand, category, fitment, condition)
values ('8bb86f5a-c5ba-4700-a2cc-000000000010', '8bb86f5a-c5ba-4700-a2cc-000000000001',
  'Message test listing', 1, 'Honda', 'Engine', 'Civic', 'New');

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'listing_messages'
  ) then
    raise exception 'listing_messages is missing from the Realtime publication';
  end if;
end
$$;

set local role authenticated;
set local request.jwt.claim.sub = '8bb86f5a-c5ba-4700-a2cc-000000000002';

insert into public.listing_messages (listing_id, buyer, body)
values ('8bb86f5a-c5ba-4700-a2cc-000000000010', '8bb86f5a-c5ba-4700-a2cc-000000000002', 'Buyer message');

set local request.jwt.claim.sub = '8bb86f5a-c5ba-4700-a2cc-000000000001';
do $$
begin
  if not exists (
    select 1 from public.listing_messages
    where listing_id = '8bb86f5a-c5ba-4700-a2cc-000000000010' and body = 'Buyer message'
  ) then
    raise exception 'Seller could not read the buyer message';
  end if;
end
$$;

insert into public.listing_messages (listing_id, buyer, body)
values ('8bb86f5a-c5ba-4700-a2cc-000000000010', '8bb86f5a-c5ba-4700-a2cc-000000000002', 'Seller reply');

set local request.jwt.claim.sub = '8bb86f5a-c5ba-4700-a2cc-000000000002';
do $$
begin
  if not exists (
    select 1 from public.listing_messages
    where listing_id = '8bb86f5a-c5ba-4700-a2cc-000000000010' and body = 'Seller reply'
  ) then
    raise exception 'Buyer could not read the seller reply';
  end if;
end
$$;

set local request.jwt.claim.sub = '8bb86f5a-c5ba-4700-a2cc-000000000003';
do $$
begin
  if exists (
    select 1 from public.listing_messages
    where listing_id = '8bb86f5a-c5ba-4700-a2cc-000000000010'
  ) then
    raise exception 'Unrelated user could read the private thread';
  end if;
end
$$;

rollback;
select 'Realtime publication and participant visibility passed' as result;
