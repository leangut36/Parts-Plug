alter table public.marketplace_orders add column is_sandbox boolean not null default false;

alter policy verified_reviews_buyer_insert on public.verified_purchase_reviews with check (
  exists (select 1 from public.marketplace_orders o where o.id = order_id
    and o.buyer_id = (select auth.uid()) and not o.is_sandbox
    and o.seller_id = verified_purchase_reviews.seller_id and o.status = 'paid')
);

create table public.sandbox_checkout_listings (
  listing_id uuid primary key references public.listings (id) on delete cascade,
  stripe_destination text not null check (stripe_destination ~ '^acct_[A-Za-z0-9]+$')
);
create table public.sandbox_checkout_reservations (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings (id),
  buyer_id uuid not null references auth.users (id),
  seller_id uuid not null references auth.users (id),
  stripe_destination text not null,
  item_title text not null,
  item_subtotal_cents integer not null check (item_subtotal_cents between 50 and 99999999),
  item_condition text,
  item_fitment text,
  item_description text,
  created_at timestamptz not null default now(),
  status text not null default 'open' check (status in ('open', 'expired', 'paid')),
  stripe_session_id text unique,
  stripe_payment_intent text unique,
  order_id uuid unique references public.marketplace_orders (id),
  check (buyer_id <> seller_id)
);

create unique index sandbox_checkout_open_listing_idx
  on public.sandbox_checkout_reservations (listing_id) where status = 'open';

alter table public.sandbox_checkout_listings enable row level security;
alter table public.sandbox_checkout_reservations enable row level security;
revoke all on public.sandbox_checkout_listings, public.sandbox_checkout_reservations from public, anon, authenticated;
grant select, insert, update, delete on public.sandbox_checkout_listings to service_role;
grant select, insert, update on public.sandbox_checkout_reservations to service_role;

create function public.reserve_sandbox_checkout(p_listing uuid, p_buyer uuid)
returns public.sandbox_checkout_reservations
language plpgsql set search_path = ''
as $$
declare
  item public.listings;
  destination text;
  reservation public.sandbox_checkout_reservations;
begin
  select * into item from public.listings where id = p_listing for update;
  select stripe_destination into destination from public.sandbox_checkout_listings
    where listing_id = p_listing for update;
  if destination is null or item.sold or item.user_id = p_buyer
    or item.price < 0.50 or item.price > 999999.99 then
    raise exception 'Listing unavailable for sandbox checkout';
  end if;

  select * into reservation from public.sandbox_checkout_reservations
    where listing_id = p_listing and status = 'open';
  if found then
    if reservation.buyer_id <> p_buyer then
      raise exception 'Listing reserved by another buyer';
    end if;
    return reservation;
  end if;

  insert into public.sandbox_checkout_reservations (
    listing_id, buyer_id, seller_id, stripe_destination, item_title, item_subtotal_cents,
    item_condition, item_fitment, item_description
  ) values (
    p_listing, p_buyer, item.user_id, destination, item.title, round(item.price * 100),
    left(item.condition, 120), left(item.fitment, 200), left(item.description, 12000)
  ) returning * into reservation;
  return reservation;
end;
$$;

create function public.finish_sandbox_checkout(
  p_reservation uuid, p_session text, p_amount integer, p_paid boolean, p_intent text
)
returns void
language plpgsql set search_path = ''
as $$
declare
  reservation public.sandbox_checkout_reservations;
  completed_order uuid;
begin
  if p_amount is null or p_session is null or p_paid is null or p_session !~ '^cs_test_[A-Za-z0-9]+$' then
    raise exception 'Expected a sandbox session';
  end if;
  if p_paid and (p_intent is null or p_intent !~ '^pi_[A-Za-z0-9]+$') then
    raise exception 'Expected a sandbox payment intent';
  end if;
  select * into strict reservation from public.sandbox_checkout_reservations
    where id = p_reservation for update;
  if reservation.item_subtotal_cents <> p_amount
    or (reservation.stripe_session_id is not null and reservation.stripe_session_id <> p_session)
    or (reservation.stripe_payment_intent is not null and reservation.stripe_payment_intent is distinct from p_intent) then
    raise exception 'Session does not match the reservation';
  end if;
  if reservation.status <> 'open' then
    return;
  end if;

  update public.sandbox_checkout_reservations
    set status = case when p_paid then 'paid' else 'expired' end,
      stripe_session_id = p_session, stripe_payment_intent = p_intent
    where id = p_reservation;

  if p_paid then
    insert into public.marketplace_orders (
      listing_id, buyer_id, seller_id, item_title, item_subtotal_cents,
      item_condition, item_fitment, item_description, is_sandbox
    ) values (
      reservation.listing_id, reservation.buyer_id, reservation.seller_id, reservation.item_title,
      reservation.item_subtotal_cents, reservation.item_condition, reservation.item_fitment,
      reservation.item_description, true
    ) returning id into completed_order;
    update public.sandbox_checkout_reservations set order_id = completed_order where id = p_reservation;
    -- Sandbox orders must never change a marketplace listing's sold flag.
    delete from public.sandbox_checkout_listings where listing_id = reservation.listing_id;
  end if;
end;
$$;

create function public.record_sandbox_refund(p_reservation uuid, p_intent text, p_amount integer)
returns void
language plpgsql set search_path = ''
as $$
declare
  reservation public.sandbox_checkout_reservations;
begin
  select * into strict reservation from public.sandbox_checkout_reservations
    where id = p_reservation for update;
  if reservation.order_id is null or reservation.stripe_payment_intent is distinct from p_intent
    or reservation.item_subtotal_cents is distinct from p_amount then
    raise exception 'Refund does not match a completed sandbox order';
  end if;
  update public.marketplace_orders set status = 'refunded'
    where id = reservation.order_id and is_sandbox;
end;
$$;

revoke execute on function public.reserve_sandbox_checkout(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.finish_sandbox_checkout(uuid, text, integer, boolean, text) from public, anon, authenticated;
revoke execute on function public.record_sandbox_refund(uuid, text, integer) from public, anon, authenticated;
grant execute on function public.reserve_sandbox_checkout(uuid, uuid) to service_role;
grant execute on function public.finish_sandbox_checkout(uuid, text, integer, boolean, text) to service_role;
grant execute on function public.record_sandbox_refund(uuid, text, integer) to service_role;
