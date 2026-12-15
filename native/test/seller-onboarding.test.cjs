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
test('complete profile without inventory leaves first listing outstanding', () => {
  const result = getSellerOnboardingProgress(completeProfile, []);
  assert.equal(result.completed, 4);
  assert.equal(result.items[4].key, 'firstListing');
});
test('active listing completes onboarding', () => {
  const result = getSellerOnboardingProgress(completeProfile, [{ sold: false }]);
  assert.equal(result.completed, 5);
  assert.equal(result.percent, 100);
  assert.equal(result.ready, true);
});
test('sold-only inventory does not count as an active first listing', () => {
  const result = getSellerOnboardingProgress(completeProfile, [{ sold: true }]);
  assert.equal(result.ready, false);
});
test('invalid handling days and unsupported fulfillment remain incomplete', () => {
  const result = getSellerOnboardingProgress({ ...completeProfile, handling_days: '30', fulfillment_method: 'courier' }, [{ sold: false }]);
  assert.equal(result.items[3].complete, false);
  assert.equal(result.ready, false);
});
test('whitespace-only profile fields do not count', () => {
  const result = getSellerOnboardingProgress({ ...completeProfile, display_name: '  ', specialty: ' ' }, [{ sold: false }]);
  assert.equal(result.items[0].complete, false);
  assert.equal(result.items[2].complete, false);
});
