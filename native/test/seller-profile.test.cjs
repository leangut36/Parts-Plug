const test = require('node:test');
const assert = require('node:assert/strict');
const { validateSellerProfile } = require('../lib/seller-profile');

test('normalizes and accepts a complete seller profile', () => {
  const result = validateSellerProfile({ display_name:'  NoVA Parts  ', bio:' BMW parts ', specialty:'B58', fulfillment_method:'both', handling_days:'2' });
  assert.equal(result.ok, true);
  assert.deepEqual(result.value, { display_name:'NoVA Parts', bio:'BMW parts', specialty:'B58', fulfillment_method:'both', handling_days:2 });
});
test('rejects missing or overlong shop names', () => {
  assert.equal(validateSellerProfile({display_name:'A'}).ok, false);
  assert.equal(validateSellerProfile({display_name:'x'.repeat(41)}).ok, false);
});
test('rejects unsupported fulfillment values', () => {
  assert.match(validateSellerProfile({display_name:'Shop', fulfillment_method:'courier'}).error, /Choose shipping/);
});
test('rejects negative, fractional, nonnumeric and excessive handling days', () => {
  for (const handling_days of ['0','-1','1.5','abc','15','']) assert.equal(validateSellerProfile({display_name:'Shop',handling_days}).ok, false);
});
test('accepts zero-day handling and enforces description limits', () => {
  assert.equal(validateSellerProfile({display_name:'Shop',handling_days:'1'}).ok, true);
  assert.equal(validateSellerProfile({display_name:'Shop',bio:'x'.repeat(501)}).ok, false);
});

test('uses database fulfillment enum values and rejects the old local_pickup value', () => {
  assert.equal(validateSellerProfile({display_name:'Shop',fulfillment_method:'pickup',handling_days:'1'}).ok, true);
  assert.equal(validateSellerProfile({display_name:'Shop',fulfillment_method:'local_pickup',handling_days:'1'}).ok, false);
});
