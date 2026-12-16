const test = require('node:test');
const assert = require('node:assert/strict');
const { getSellerOnboardingProgress } = require('../lib/seller-onboarding');
const completeProfile = { display_name: 'Northside Parts', bio: 'Quality OEM and performance parts for enthusiasts.', specialty: 'BMW and Honda', fulfillment_method: 'shipping', handling_days: '3' };

test('empty seller profile starts at zero', () => {
  const result = getSellerOnboardingProgress({}, []);
  assert.equal(result.completed, 0);
  assert.equal(result.percent, 0);
  assert.equal(result.ready, false);
});

test('complete profile without inventory leaves listing steps outstanding', () => {
  const result = getSellerOnboardingProgress(completeProfile, []);
  assert.equal(result.completed, 4);
  assert.equal(result.total, 6);
  assert.equal(result.items[4].key, 'firstListing');
  assert.equal(result.items[5].key, 'listingPhoto');
});

test('active listing completes publication step but photo step remains until an image exists', () => {
  const result = getSellerOnboardingProgress(completeProfile, [{ title: 'B58 charge pipe', sold: false }]);
  assert.equal(result.items[4].complete, true);
  assert.equal(result.items[5].complete, false);
  assert.equal(result.ready, false);
});

test('a published listing with a photo completes seller onboarding', () => {
  const result = getSellerOnboardingProgress(completeProfile, [{ title: 'B58 charge pipe', sold: false, photo_path: 'listings/part-1.jpg' }]);
  assert.equal(result.completed, 6);
  assert.equal(result.percent, 100);
  assert.equal(result.ready, true);
});

test('sold-only inventory does not count toward onboarding', () => {
  const result = getSellerOnboardingProgress(completeProfile, [{ title: 'B58 charge pipe', sold: true, photo_path: 'part.jpg' }]);
  assert.equal(result.ready, false);
});

test('invalid handling days and unsupported fulfillment remain incomplete', () => {
  const result = getSellerOnboardingProgress({ ...completeProfile, handling_days: '30', fulfillment_method: 'courier' }, [{ title: 'Part', sold: false, photo_path: 'part.jpg' }]);
  assert.equal(result.items[3].complete, false);
  assert.equal(result.ready, false);
});

test('whitespace-only profile fields do not count', () => {
  const result = getSellerOnboardingProgress({ ...completeProfile, display_name: '  ', specialty: ' ' }, [{ title: 'Part', sold: false, photo_path: 'part.jpg' }]);
  assert.equal(result.items[0].complete, false);
  assert.equal(result.items[2].complete, false);
});
