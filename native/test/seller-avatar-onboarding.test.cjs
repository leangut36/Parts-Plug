const test = require('node:test');
const assert = require('node:assert/strict');
const { getSellerOnboardingProgress } = require('../lib/seller-onboarding');

const profile = {
  display_name: 'Northside Parts',
  bio: 'Quality OEM and performance parts for enthusiasts.',
  specialty: 'BMW and Honda',
  fulfillment_method: 'shipping',
  handling_days: '3'
};
const inventory = [{ title: 'B58 charge pipe', price: 149.99, sold: false, photo_path: 'listings/b58.jpg' }];

test('a complete profile and listing still needs a recognizable shop photo', () => {
  const result = getSellerOnboardingProgress(profile, inventory, '');
  assert.equal(result.completed, 6);
  assert.equal(result.total, 7);
  assert.equal(result.ready, false);
  assert.equal(result.nextStep.key, 'shopPhoto');
  assert.deepEqual(result.readiness.blockingKeys, ['shopPhoto']);
});

test('a safe seller avatar storage key completes the final onboarding step', () => {
  const result = getSellerOnboardingProgress(profile, inventory, 'seller-avatars/user-1/avatar.jpg');
  assert.equal(result.completed, 7);
  assert.equal(result.percent, 100);
  assert.equal(result.ready, true);
  assert.equal(result.nextStep, null);
});

test('an HTTPS avatar URL is accepted for migrated profiles', () => {
  assert.equal(getSellerOnboardingProgress(profile, inventory, 'https://cdn.example.com/shop.jpg').ready, true);
});

test('unsafe avatar references do not unlock public storefront readiness', () => {
  for (const value of ['javascript:alert(1)', '../private.jpg', 'http://cdn.example.com/shop.jpg', '/absolute/avatar.jpg']) {
    const result = getSellerOnboardingProgress(profile, inventory, value);
    assert.equal(result.ready, false, value);
    assert.equal(result.nextStep.key, 'shopPhoto', value);
  }
});

test('avatar path stored on the profile is used when no explicit path is passed', () => {
  assert.equal(getSellerOnboardingProgress({ ...profile, avatar_path: 'avatars/shop.jpg' }, inventory).ready, true);
});
