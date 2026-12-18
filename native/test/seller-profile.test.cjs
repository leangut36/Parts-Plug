const test = require('node:test');
const assert = require('node:assert/strict');
const { validateSellerProfile } = require('../lib/seller-profile');

const valid = {
  display_name: 'NoVA Parts',
  bio: 'Quality OEM and performance parts for enthusiasts.',
  specialty: 'BMW and Honda',
  fulfillment_method: 'both',
  handling_days: '2'
};

test('normalizes and accepts a complete launch-ready seller profile', () => {
  const result = validateSellerProfile({ ...valid, display_name: '  NoVA Parts  ', bio: ' Quality OEM and performance parts for enthusiasts. ' });
  assert.equal(result.ok, true);
  assert.deepEqual(result.value, { ...valid, display_name: 'NoVA Parts', bio: 'Quality OEM and performance parts for enthusiasts.', handling_days: 2 });
});

test('rejects missing or overlong shop names', () => {
  assert.equal(validateSellerProfile({ ...valid, display_name: 'A' }).ok, false);
  assert.equal(validateSellerProfile({ ...valid, display_name: 'x'.repeat(41) }).ok, false);
});

test('requires a 20 to 500 character shop story after trimming', () => {
  assert.match(validateSellerProfile({ ...valid, bio: 'Too short' }).error, /20–500/);
  assert.match(validateSellerProfile({ ...valid, bio: 'x'.repeat(501) }).error, /20–500/);
  assert.equal(validateSellerProfile({ ...valid, bio: 'x'.repeat(20) }).ok, true);
  assert.equal(validateSellerProfile({ ...valid, bio: ' '.repeat(30) }).ok, false);
});

test('requires a 2 to 80 character specialty after trimming', () => {
  assert.match(validateSellerProfile({ ...valid, specialty: ' ' }).error, /2–80/);
  assert.match(validateSellerProfile({ ...valid, specialty: 'x'.repeat(81) }).error, /2–80/);
  assert.equal(validateSellerProfile({ ...valid, specialty: ' BB ' }).ok, true);
});

test('rejects unsupported fulfillment values', () => {
  assert.match(validateSellerProfile({ ...valid, fulfillment_method: 'courier' }).error, /Choose shipping/);
});

test('rejects negative, fractional, nonnumeric and excessive handling days', () => {
  for (const handling_days of ['0', '-1', '1.5', 'abc', '15', '']) {
    assert.equal(validateSellerProfile({ ...valid, handling_days }).ok, false, handling_days);
  }
});

test('accepts the database pickup value and rejects the legacy local_pickup value', () => {
  assert.equal(validateSellerProfile({ ...valid, fulfillment_method: 'pickup' }).ok, true);
  assert.equal(validateSellerProfile({ ...valid, fulfillment_method: 'local_pickup' }).ok, false);
});
