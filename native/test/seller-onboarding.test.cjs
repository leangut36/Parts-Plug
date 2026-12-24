const test = require('node:test');
const assert = require('node:assert/strict');
const {
  getSellerOnboardingProgress,
  SELLER_ONBOARDING_LISTING_SELECT,
  isUsablePhotoReference
} = require('../lib/seller-onboarding');

const completeProfile = {
  display_name: 'Northside Parts',
  avatar_path: 'seller-avatars/test/shop.jpg',
  bio: 'Quality OEM and performance parts for enthusiasts.',
  specialty: 'BMW and Honda',
  fulfillment_method: 'shipping',
  handling_days: '3'
};

test('inventory projection includes every field needed for launch readiness', () => {
  assert.deepEqual(
    SELLER_ONBOARDING_LISTING_SELECT.split(','),
    ['id', 'title', 'price', 'sold', 'photo_path', 'extra_photos']
  );
});

test('empty seller profile starts at zero', () => {
  const result = getSellerOnboardingProgress({}, []);
  assert.equal(result.completed, 0);
  assert.equal(result.percent, 0);
  assert.equal(result.ready, false);
});

test('complete profile without inventory leaves listing steps outstanding', () => {
  const result = getSellerOnboardingProgress(completeProfile, []);
  assert.equal(result.completed, 5);
  assert.equal(result.total, 7);
  assert.equal(result.nextStep.key, 'firstListing');
});

test('priced active listing completes publication but not photo step', () => {
  const result = getSellerOnboardingProgress(completeProfile, [
    { title: 'B58 charge pipe', price: 149.99, sold: false }
  ]);
  assert.equal(result.items[4].complete, true);
  assert.equal(result.items[5].complete, false);
  assert.equal(result.nextStep.key, 'listingPhoto');
});

test('listing with a photo completes onboarding', () => {
  const result = getSellerOnboardingProgress(completeProfile, [
    { title: 'B58 charge pipe', price: 149.99, sold: false, photo_path: 'listings/part-1.jpg' }
  ]);
  assert.equal(result.completed, 6);
  assert.equal(result.percent, 100);
  assert.equal(result.ready, true);
});

test('sold-only inventory does not count toward onboarding', () => {
  const result = getSellerOnboardingProgress(completeProfile, [
    { title: 'B58 charge pipe', price: 149.99, sold: true, photo_path: 'part.jpg' }
  ]);
  assert.equal(result.ready, false);
});

test('invalid handling days and unsupported fulfillment remain incomplete', () => {
  const result = getSellerOnboardingProgress(
    { ...completeProfile, handling_days: '30', fulfillment_method: 'courier' },
    [{ title: 'Part', price: 10, sold: false, photo_path: 'part.jpg' }]
  );
  assert.equal(result.items[3].complete, false);
  assert.equal(result.ready, false);
});

test('whitespace-only profile fields do not count', () => {
  const result = getSellerOnboardingProgress(
    { ...completeProfile, display_name: '  ', specialty: ' ' },
    [{ title: 'Part', price: 10, sold: false, photo_path: 'part.jpg' }]
  );
  assert.equal(result.items[0].complete, false);
  assert.equal(result.items[2].complete, false);
});

test('returns the first actionable blocker in checklist order', () => {
  const result = getSellerOnboardingProgress(completeProfile, []);
  assert.equal(result.nextStep.key, 'firstListing');
  assert.equal(result.remainingItems.length, 2);
  assert.equal(result.activeListings, 0);
});

test('advances next action when listing is published without a photo', () => {
  const result = getSellerOnboardingProgress(completeProfile, [
    { title: 'B58 charge pipe', price: 149.99, sold: false }
  ]);
  assert.equal(result.nextStep.key, 'listingPhoto');
  assert.equal(result.activeListings, 1);
});

test('completed onboarding has no next action and counts active listings', () => {
  const result = getSellerOnboardingProgress(completeProfile, [
    { title: 'B58 charge pipe', price: 149.99, sold: false, photo_path: 'parts/b58.jpg' },
    { title: 'M Sport wheels', price: 500, sold: true, photo_path: 'wheels.jpg' }
  ]);
  assert.equal(result.nextStep, null);
  assert.equal(result.remainingItems.length, 0);
  assert.equal(result.activeListings, 1);
});

test('unpriced, zero-priced, and invalid-priced drafts do not count', () => {
  const result = getSellerOnboardingProgress(completeProfile, [
    { title: 'B58 charge pipe', sold: false },
    { title: 'M Sport wheels', price: 0, sold: false, photo_path: 'wheels.jpg' },
    { title: 'Turbo inlet', price: 'not-a-price', sold: false, photo_path: 'turbo.jpg' }
  ]);
  assert.equal(result.items[4].complete, false);
  assert.equal(result.items[5].complete, false);
  assert.equal(result.activeListings, 0);
  assert.equal(result.nextStep.key, 'firstListing');
});

test('valid priced listing counts while sold and malformed rows are excluded', () => {
  const result = getSellerOnboardingProgress(completeProfile, [
    { title: 'B58 charge pipe', price: '149.99', sold: false, photo_path: 'parts/b58.jpg' },
    { title: 'M Sport wheels', price: 500, sold: true, photo_path: 'wheels.jpg' },
    null
  ]);
  assert.equal(result.items[4].complete, true);
  assert.equal(result.items[5].complete, true);
  assert.equal(result.activeListings, 1);
  assert.equal(result.ready, true);
});

test('exposes ordered launch blockers and an actionable next step', () => { const r = getSellerOnboardingProgress(completeProfile, [{ title: 'B58 charge pipe', price: 149.99, sold: false }]); assert.equal(r.readiness.state, 'incomplete'); assert.deepEqual(r.readiness.blockingKeys, ['listingPhoto']); assert.match(r.readiness.detail, /photo showing the actual part/); });
test('marks a complete storefront buyer-ready', () => { const r = getSellerOnboardingProgress(completeProfile, [{ title: 'B58 charge pipe', price: 149.99, sold: false, photo_path: 'parts/b58.jpg' }]); assert.equal(r.readiness.state, 'ready'); assert.deepEqual(r.readiness.blockingKeys, []); });

test('malformed photo objects do not satisfy the seller launch photo requirement', () => {
  for (const photos of [[{}], [{ path: '' }], [null], [42]]) {
    const result = getSellerOnboardingProgress(completeProfile, [
      { title: 'B58 charge pipe', price: 149.99, sold: false, photos }
    ]);
    assert.equal(result.items[5].complete, false);
    assert.equal(result.ready, false);
    assert.equal(result.nextStep.key, 'listingPhoto');
  }
});

test('accepts a non-empty stored photo path in a photo object', () => {
  const result = getSellerOnboardingProgress(completeProfile, [
    { title: 'B58 charge pipe', price: 149.99, sold: false, photos: [{ path: 'listings/b58.jpg' }] }
  ]);
  assert.equal(result.items[5].complete, true);
  assert.equal(result.ready, true);
});

test('accepts a non-empty legacy string photo reference', () => {
  const result = getSellerOnboardingProgress(completeProfile, [
    { title: 'B58 charge pipe', price: 149.99, sold: false, photos: ['listings/b58.jpg'] }
  ]);
  assert.equal(result.items[5].complete, true);
});

test('seller launch photo validation accepts safe storage keys and HTTPS URLs', () => {
  assert.equal(isUsablePhotoReference('listings/part-1.jpg'), true);
  assert.equal(isUsablePhotoReference('https://cdn.example.com/parts/part-1.jpg?token=abc'), true);
});

test('seller launch photo validation rejects unsafe schemes and path traversal', () => {
  for (const value of ['javascript:alert(1)', 'http://cdn.example.com/part.jpg', '../private/part.jpg', 'listings/../../private.jpg', '/absolute/part.jpg', 'https://user:pass@cdn.example.com/part.jpg', '']) {
    assert.equal(isUsablePhotoReference(value), false, value);
  }
});

test('malformed photo references do not unlock storefront readiness', () => {
  for (const photo of ['javascript:alert(1)', '../private.jpg', 'http://example.com/part.jpg']) {
    const result = getSellerOnboardingProgress(completeProfile, [
      { title: 'B58 charge pipe', price: 149.99, sold: false, photo_path: photo }
    ]);
    assert.equal(result.items[5].complete, false);
    assert.equal(result.ready, false);
    assert.equal(result.nextStep.key, 'listingPhoto');
  }
});

test('accepts the actual extra_photos listing column for onboarding', () => {
  const result = getSellerOnboardingProgress(completeProfile, [
    { title: 'B58 charge pipe', price: 149.99, sold: false, extra_photos: ['listings/b58-extra.jpg'] }
  ]);
  assert.equal(result.items[5].complete, true);
  assert.equal(result.ready, true);
});
