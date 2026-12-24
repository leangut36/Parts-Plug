'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { summarizeSellerTrackingReuse } = require('../lib/seller-tracking-reuse');
const now = Date.parse('2026-12-24T12:00:00Z');
const order = (id, extra = {}) => ({ id, seller_id: 'seller-1', status: 'shipped', test_mode: true, carrier: 'UPS', tracking_number: '1Z999AA10123456784', ...extra });

test('flags both active seller orders sharing the same carrier and tracking number', () => {
  assert.deepEqual(summarizeSellerTrackingReuse([order('a'), order('b')], [], 'seller-1', now), { count: 2, orderIds: ['a', 'b'] });
});
test('does not flag different carriers or tracking numbers', () => {
  const result = summarizeSellerTrackingReuse([order('a'), order('b', { tracking_number: '9400111899223856928499' })], [], 'seller-1', now);
  assert.deepEqual(result, { count: 0, orderIds: [] });
});
test('ignores delivered, refunded, live and other-seller orders', () => {
  const result = summarizeSellerTrackingReuse([
    order('a'), order('b', { status: 'delivered' }), order('c', { test_mode: false }),
    order('d', { seller_id: 'seller-2' }), order('e', { status: 'refunded' })
  ], [], 'seller-1', now);
  assert.deepEqual(result, { count: 0, orderIds: [] });
});
test('uses the latest correction and never falls back after an invalid correction', () => {
  const orders = [order('a'), order('b')];
  const events = [{ order_id: 'a', event_type: 'tracking_updated', created_at: '2026-12-24T11:00:00Z', carrier: 'UPS', tracking_number: '' }];
  assert.deepEqual(summarizeSellerTrackingReuse(orders, events, 'seller-1', now), { count: 0, orderIds: [] });
});
test('returns an empty result for missing seller identity or malformed collections', () => {
  assert.deepEqual(summarizeSellerTrackingReuse(null, null, '', now), { count: 0, orderIds: [] });
});
test('normalizes spaces and hyphens before comparing tracking numbers', () => {
  const result = summarizeSellerTrackingReuse([order('a'), order('b', { tracking_number: '1Z999-AA10 1234-56784' })], [], 'seller-1', now);
  assert.deepEqual(result, { count: 2, orderIds: ['a', 'b'] });
});
