'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { verifiedOrderReviewLabel } = require('../lib/verified-order-review');

test('labels a review linked to its delivered test order', () => {
  assert.equal(verifiedOrderReviewLabel({orderId:'o1'}, {id:'o1',testMode:true,status:'delivered'}), 'Verified test purchase');
});
test('does not verify a review linked to another order', () => {
  assert.equal(verifiedOrderReviewLabel({orderId:'o2'}, {id:'o1',testMode:true,status:'delivered'}), 'Unverified review');
});
test('does not verify reviews before delivery', () => {
  assert.equal(verifiedOrderReviewLabel({orderId:'o1'}, {id:'o1',testMode:true,status:'shipped'}), 'Unverified review');
});
test('does not imply live purchase verification for non-test orders', () => {
  assert.equal(verifiedOrderReviewLabel({orderId:'o1'}, {id:'o1',testMode:false,status:'delivered'}), 'Unverified review');
});
test('fails closed for missing review or order data', () => {
  assert.equal(verifiedOrderReviewLabel(null, {id:'o1',testMode:true,status:'delivered'}), 'Unverified review');
  assert.equal(verifiedOrderReviewLabel({orderId:'o1'}, null), 'Unverified review');
});
