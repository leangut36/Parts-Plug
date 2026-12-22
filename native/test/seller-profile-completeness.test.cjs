'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { sellerProfileCompleteness } = require('../lib/seller-profile-completeness');

const completeSeller = {
  displayName: 'Northside Parts',
  bio: 'Used and refurbished parts inspected before listing.',
  specialty: 'BMW drivetrain',
  fulfillmentMethod: 'both',
  handlingDays: 3
};

test('recognizes a complete seller storefront without implying verification', () => {
  const result = sellerProfileCompleteness(completeSeller);
  assert.equal(result.completed, 5);
  assert.equal(result.percent, 100);
  assert.equal(result.complete, true);
  assert.equal(result.nextStep, null);
  assert.equal(result.label, 'Profile details 5/5');
});

test('identifies the first missing public profile detail', () => {
  const result = sellerProfileCompleteness({ ...completeSeller, bio: '' });
  assert.equal(result.completed, 4);
  assert.equal(result.nextStep.key, 'description');
  assert.equal(result.nextStep.label, 'Shop description');
});

test('rejects unsupported fulfillment and invalid handling time', () => {
  const result = sellerProfileCompleteness({ ...completeSeller, fulfillmentMethod: 'courier', handlingDays: 0 });
  assert.equal(result.completed, 3);
  assert.equal(result.nextStep.key, 'fulfillment');
});

test('handles absent or malformed seller profiles safely', () => {
  const result = sellerProfileCompleteness(null);
  assert.equal(result.completed, 0);
  assert.equal(result.percent, 0);
  assert.equal(result.nextStep.key, 'shopName');
});

test('enforces description and specialty length limits', () => {
  const result = sellerProfileCompleteness({ ...completeSeller, bio: 'short', specialty: 'x'.repeat(81) });
  assert.equal(result.completed, 3);
});
