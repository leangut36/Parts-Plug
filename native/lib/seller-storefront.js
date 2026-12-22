'use strict';

const SELLER_STOREFRONT_SELECT = [
  'user_id', 'display_name', 'bio', 'specialty', 'avatar_path',
  'fulfillment_method', 'handling_days', 'active_listing_count',
  'review_count', 'average_rating'
].join(',');

function safeCount(value) {
  const number = Number(value);
  return Number.isSafeInteger(number) && number >= 0 ? number : 0;
}

function safeRating(value) {
  if (value === null || value === undefined || value === '') return null;
  const number = Number(value);
  return Number.isFinite(number) && number >= 1 && number <= 5
    ? Math.round(number * 100) / 100
    : null;
}

// Convert the RLS-protected seller_storefront_summary row into a stable,
// presentation-safe public profile model. Never expose private seller fields.
function getSellerStorefrontViewModel(row) {
  if (!row || typeof row !== 'object' || Array.isArray(row) ||
      typeof row.user_id !== 'string' || !row.user_id.trim()) return null;

  const displayName = typeof row.display_name === 'string' ? row.display_name.trim() : '';
  const bio = typeof row.bio === 'string' ? row.bio.trim() : '';
  const specialty = typeof row.specialty === 'string' ? row.specialty.trim() : '';
  const fulfillment = ['shipping', 'pickup', 'both'].includes(row.fulfillment_method)
    ? row.fulfillment_method : null;
  const handlingDays = Number(row.handling_days);
  const validHandlingDays = Number.isInteger(handlingDays) && handlingDays >= 1 && handlingDays <= 14
    ? handlingDays : null;
  const listingCount = safeCount(row.active_listing_count);
  const reviewCount = safeCount(row.review_count);
  const rating = safeRating(row.average_rating);

  return {
    userId: row.user_id.trim(),
    displayName: displayName || 'PartsPlug seller',
    bio,
    specialty,
    avatarPath: typeof row.avatar_path === 'string' && row.avatar_path.trim()
      ? row.avatar_path.trim() : null,
    fulfillment,
    handlingDays: validHandlingDays,
    activeListingCount: listingCount,
    reviewCount,
    averageRating: reviewCount > 0 ? rating : null,
    ratingLabel: reviewCount > 0 && rating !== null
      ? rating.toFixed(2) + ' (' + reviewCount + (reviewCount === 1 ? ' review' : ' reviews') + ')'
      : 'No reviews yet',
    listingLabel: listingCount + (listingCount === 1 ? ' active listing' : ' active listings'),
    canShowShippingEstimate: fulfillment !== null && fulfillment !== 'pickup' && validHandlingDays !== null
  };
}

module.exports = { SELLER_STOREFRONT_SELECT, getSellerStorefrontViewModel };
