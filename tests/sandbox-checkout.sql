insert into public.sandbox_checkout_listings (listing_id, stripe_destination)
values ('8bb86f5a-c5ba-4700-a2cc-000000000010', 'acct_TestSeller');

set local role service_role;
do $$
declare
  listing constant uuid := '8bb86f5a-c5ba-4700-a2cc-000000000010';
  buyer constant uuid := '8bb86f5a-c5ba-4700-a2cc-000000000002';
  other_buyer constant uuid := '8bb86f5a-c5ba-4700-a2cc-000000000003';
  reservation public.sandbox_checkout_reservations;
  next_reservation public.sandbox_checkout_reservations;
begin
  reservation := public.reserve_sandbox_checkout(listing, buyer);
  if (public.reserve_sandbox_checkout(listing, buyer)).id <> reservation.id then
    raise exception 'Retry created another reservation';
  end if;
  begin
    perform public.reserve_sandbox_checkout(listing, other_buyer);
    raise exception 'Second buyer could reserve the same listing' using errcode = '22023';
  exception when raise_exception then null;
  end;
  begin
    perform public.finish_sandbox_checkout(reservation.id, 'cs_live_Fixture', 100, true, 'pi_Fixture');
    raise exception 'Live checkout accepted' using errcode = '22023';
  exception when raise_exception then null;
  end;
  begin
    perform public.finish_sandbox_checkout(reservation.id, 'cs_test_Expired', 110, false, null);
    raise exception 'Amount mismatch accepted' using errcode = '22023';
  exception when raise_exception then null;
  end;
  perform public.finish_sandbox_checkout(reservation.id, 'cs_test_Expired', 100, false, null);
  next_reservation := public.reserve_sandbox_checkout(listing, other_buyer);
  perform public.finish_sandbox_checkout(next_reservation.id, 'cs_test_Fixture', 100, true, 'pi_Fixture');
  perform public.finish_sandbox_checkout(next_reservation.id, 'cs_test_Fixture', 100, true, 'pi_Fixture');
  if (select count(*) from public.marketplace_orders where listing_id = listing and is_sandbox) <> 1 then
    raise exception 'Expected exactly one sandbox order';
  end if;
  perform public.record_sandbox_refund(next_reservation.id, 'pi_Fixture', 100);
  perform public.record_sandbox_refund(next_reservation.id, 'pi_Fixture', 100);
  if not exists (select 1 from public.marketplace_orders where listing_id = listing and is_sandbox and status = 'refunded') then
    raise exception 'Full sandbox refund was not reconciled';
  end if;
  if exists (select 1 from public.listings where id = listing and sold) then
    raise exception 'Sandbox payment changed marketplace availability';
  end if;
  if has_function_privilege('authenticated', 'public.reserve_sandbox_checkout(uuid, uuid)', 'execute') then
    raise exception 'Browser can reserve without sandbox verification';
  end if;
end
$$;
reset role;
