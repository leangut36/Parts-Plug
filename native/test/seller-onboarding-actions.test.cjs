const test = require('node:test');
const assert = require('node:assert/strict');
const { getSellerOnboardingProgress } = require('../lib/seller-onboarding');

const completeProfile = {
  display_name: 'Northside Parts',
  bio: 'Quality OEM and performance parts for enthusiasts.',
  specialty: 'BMW and Honda',
  fulfillment_method: 'shipping',
  handling_days: '3'
};

test('each incomplete onboarding step includes a concrete seller action', () => {
  const result = getSellerOnboardingProgress({}, []);
  assert.equal(result.remainingItems.length, 6);
  for (const item of result.remainingItems) {
    assert.ok(item.action.length >= 20, item.key + ' needs actionable guidance');
  }
});

test('next action points to the first incomplete step in checklist order', () => {
  const result = getSellerOnboardingProgress(completeProfile, []);
  assert.deepEqual(result.nextAction, {
    key: 'firstListing',
    title: 'Publish your first priced part',
    instruction: 'Create an active listing with a descriptive title and a price greater than zero.'
  });
});

test('photo action becomes next after an active priced listing exists', () => {
  const result = getSellerOnboardingProgress(completeProfile, [
    { title: 'B58 charge pipe', price: 149, sold: false }
  ]);
  assert.equal(result.nextAction.key, 'listingPhoto');
  assert.match(result.nextAction.instruction, /actual part and its condition/);
});

test('completed storefront has no next action or blocking steps', () => {
  const result = getSellerOnboardingProgress(completeProfile, [
    { title: 'B58 charge pipe', price: 149, sold: false, photo_path: 'parts/b58.jpg' }
  ]);
  assert.equal(result.nextAction, null);
  assert.deepEqual(result.readiness.blockingKeys, []);
});

test('guidance does not mark sold inventory as a launch-ready listing', () => {
  const result = getSellerOnboardingProgress(completeProfile, [
    { title: 'B58 charge pipe', price: 149, sold: true, photo_path: 'parts/b58.jpg' }
  ]);
  assert.equal(result.nextAction.key, 'firstListing');
});
