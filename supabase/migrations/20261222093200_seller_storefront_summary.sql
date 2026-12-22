-- Public seller storefront summary: expose only seller profile fields and aggregate marketplace stats.
-- security_invoker keeps the underlying seller_profiles, listings, and seller_reviews RLS policies active.
create or replace view public.seller_storefront_summary
with (security_invoker = true)
as
select
  profile.user_id,
  profile.display_name,
  profile.bio,
  profile.specialty,
  profile.avatar_path,
  profile.fulfillment_method,
  profile.handling_days,
  coalesce(inventory.active_listing_count, 0)::bigint as active_listing_count,
  coalesce(reviews.review_count, 0)::bigint as review_count,
  reviews.average_rating
from public.seller_profiles as profile
left join lateral (
  select count(*)::bigint as active_listing_count
  from public.listings as listing
  where listing.user_id = profile.user_id
    and listing.sold = false
) as inventory on true
left join lateral (
  select
    count(*)::bigint as review_count,
    round(avg(review.rating)::numeric, 2) as average_rating
  from public.seller_reviews as review
  inner join public.listings as reviewed_listing
    on reviewed_listing.id = review.listing_id
  where reviewed_listing.user_id = profile.user_id
) as reviews on true;

comment on view public.seller_storefront_summary is
  'Public seller storefront profile with aggregate active listing and verified review statistics; underlying table RLS remains enforced.';

grant select on public.seller_storefront_summary to anon, authenticated;
