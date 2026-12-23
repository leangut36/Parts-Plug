'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { verifiedOrderReviewLabel } = require('../lib/verified-order-review');

const order = { id: 'o1', buyerId: 'buyer-1', testMode: true, status: 'delivered' };
const review = { orderId: 'o1' };
const event = (actor_id, event_type = 'status_changed', to_status = 'delivered') => ({
  id: '1', order_id: 'o1', actor_id, event_type, to_status, created_at: '2026-12-23T12:00:00Z'
});

test('labels a review verified only after buyer-authored receipt confirmation', () => {
  assert.equal(verifiedOrderReviewLabel(review, order, [event('buyer-1')]), 'Verified test purchase');
});
test('seller or system delivery events do not verify buyer receipt', () => {
  assert.equal(verifiedOrderReviewLabel(review, order, [event('seller-1')]), 'Unverified review');
  assert.equal(verifiedOrderReviewLabel(review, order, [event(null)]), 'Unverified review');
});
test('seller delivered status without a buyer receipt event remains unverified', () => {
  assert.equal(verifiedOrderReviewLabel(review, order, []), 'Unverified review');
});
test('does not verify a review linked to another order', () => {
  assert.equal(verifiedOrderReviewLabel({orderId:'o2'}, order, [event('buyer-1')]), 'Unverified review');
});
test('does not verify undelivered or non-test orders', () => {
  assert.equal(verifiedOrderReviewLabel(review, {...order,status:'shipped'}, [event('buyer-1')]), 'Unverified review');
  assert.equal(verifiedOrderReviewLabel(review, {...order,testMode:false}, [event('buyer-1')]), 'Unverified review');
});
test('fails closed for missing or malformed event data', () => {
  assert.equal(verifiedOrderReviewLabel(null, order, [event('buyer-1')]), 'Unverified review');
  assert.equal(verifiedOrderReviewLabel(review, order, [{...event('buyer-1'),created_at:'bad'}]), 'Unverified review');
});
