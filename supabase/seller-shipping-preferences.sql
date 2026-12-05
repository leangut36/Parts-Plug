create table public.seller_shipping_preferences (
 user_id uuid primary key references auth.users(id) on delete cascade,
 carrier text not null check (carrier in ('UPS','USPS','FedEx','DHL','Other')),
 handling_days integer not null check (handling_days between 1 and 14),
 domestic_shipping boolean not null default true,
 local_pickup boolean not null default false,
 freight boolean not null default false,
 check (domestic_shipping or local_pickup or freight)
);
alter table public.seller_shipping_preferences enable row level security;
revoke all on public.seller_shipping_preferences from public, anon, authenticated;
grant select, insert, update on public.seller_shipping_preferences to authenticated;
create policy shipping_owner_read on public.seller_shipping_preferences for select to authenticated using ((select auth.uid())=user_id);
create policy shipping_owner_insert on public.seller_shipping_preferences for insert to authenticated with check ((select auth.uid())=user_id);
create policy shipping_owner_update on public.seller_shipping_preferences for update to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);