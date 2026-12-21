const test = require('node:test');
const assert = require('node:assert/strict');
const { validateSellerProfile, sellerOnboardingProgress } = require('../lib/seller-profile');
const valid = { display_name: 'NoVA Parts', bio: 'Quality OEM and performance parts for enthusiasts.', specialty: 'BMW and Honda', fulfillment_method: 'both', handling_days: '2' };

test('seller onboarding reports incomplete steps without blocking profile editing', () => {
  const result = sellerOnboardingProgress({ display_name: 'NoVA Parts', fulfillment_method: 'shipping' });
  assert.equal(result.ready, false);
  assert.equal(result.completed, 2);
  assert.equal(result.percent, 40);
  assert.deepEqual(result.steps.filter(step => !step.complete).map(step => step.key), ['shop_description', 'specialty', 'handling_time']);
});
test('seller onboarding becomes ready only when every required field is valid', () => {
  const result = sellerOnboardingProgress(valid);
  assert.equal(result.ready, true);
  assert.equal(result.completed, 5);
  assert.equal(result.percent, 100);
});
test('seller onboarding rejects invalid control characters and out-of-range handling time', () => {
  const result = sellerOnboardingProgress({ ...valid, display_name: 'Bad\\u0000Shop', handling_days: '15' });
  assert.equal(result.ready, false);
  assert.equal(result.steps.find(step => step.key === 'shop_name').complete, false);
  assert.equal(result.steps.find(step => step.key === 'handling_time').complete, false);
});
