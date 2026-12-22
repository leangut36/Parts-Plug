'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { SELLER_STOREFRONT_SELECT, getSellerStorefrontViewModel } = require('../lib/seller-storefront');

test('selects only the public seller storefront summary fields', () => {
  assert.match(SELLER_STOREFRONT_SELECT, /active_listing_count/);
  assert.match(SELLER_STOREFRONT_SELECT, /average_rating/);
  assert.doesNotMatch(SELLER_STOREFRONT_SELECT, /email|phone|address|payout/i);
});

test('builds a public storefront model with aggregate review and inventory labels', () => {
  const model = getSellerStorefrontViewModel({
    user_id: 'seller-1', display_name: '  Turbo Parts ', bio: 'Quality inspected parts',
    specialty: 'BMW', avatar_path: 'avatars/seller-1.jpg', fulfillment_method: 'both',
    handling_days: 2, active_listing_count: 4, review_count: 3, average_rating: '4.666'
  });
  assert.equal(model.displayName, 'Turbo Parts');
  assert.equal(model.averageRating, 4.67);
  assert.equal(model.ratingLabel, '4.67 (3 reviews)');
  assert.equal(model.listingLabel, '4 active listings');
  assert.equal(model.canShowShippingEstimate, true);
});

test('does not show a rating when there are no reviews', () => {
  const model = getSellerStorefrontViewModel({
    user_id: 'seller-2', review_count: 0, average_rating: 5, active_listing_count: 0
  });
  assert.equal(model.averageRating, null);
  assert.equal(model.ratingLabel, 'No reviews yet');
  assert.equal(model.listingLabel, '0 active listings');
});

test('rejects invalid profile identities and unsafe aggregate values', () => {
  assert.equal(getSellerStorefrontViewModel(null), null);
  assert.equal(getSellerStorefrontViewModel({ user_id: ' ' }), null);
  const model = getSellerStorefrontViewModel({
    user_id: 'seller-3', fulfillment_method: 'drone', handling_days: 90,
    active_listing_count: -4, review_count: -1, average_rating: 99
  });
  assert.equal(model.fulfillment, null);
  assert.equal(model.handlingDays, null);
  assert.equal(model.activeListingCount, 0);
  assert.equal(model.reviewCount, 0);
  assert.equal(model.averageRating, null);
  assert.equal(model.canShowShippingEstimate, false);
});

test('uses singular labels and permits pickup without shipping estimates', () => {
  const model = getSellerStorefrontViewModel({
    user_id: 'seller-4', fulfillment_method: 'pickup', handling_days: 1,
    active_listing_count: 1, review_count: 1, average_rating: 5
  });
  assert.equal(model.listingLabel, '1 active listing');
  assert.equal(model.ratingLabel, '5.00 (1 review)');
  assert.equal(model.canShowShippingEstimate, false);
});
