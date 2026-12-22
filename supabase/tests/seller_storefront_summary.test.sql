-- Regression checks for the public seller storefront summary view.
do $$
declare
  view_options text[];
begin
  if to_regclass('public.seller_storefront_summary') is null then
    raise exception 'seller_storefront_summary view is missing';
  end if;

  select reloptions into view_options
  from pg_class
  where oid = 'public.seller_storefront_summary'::regclass;

  if not coalesce(view_options @> array['security_invoker=true'], false) then
    raise exception 'seller_storefront_summary must use security_invoker=true';
  end if;

  if not has_table_privilege('anon', 'public.seller_storefront_summary', 'select') then
    raise exception 'anon role cannot read the public storefront summary';
  end if;

  if not has_table_privilege('authenticated', 'public.seller_storefront_summary', 'select') then
    raise exception 'authenticated role cannot read the public storefront summary';
  end if;

  if (select count(*) from information_schema.columns
      where table_schema = 'public'
        and table_name = 'seller_storefront_summary') <> 10 then
    raise exception 'seller storefront summary has an unexpected column set';
  end if;
end;
$$;

-- A zero-row read verifies the view resolves without exposing individual review authors.
select user_id, display_name, active_listing_count, review_count, average_rating
from public.seller_storefront_summary
where false;
