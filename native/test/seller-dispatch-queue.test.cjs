'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { summarizeSellerDispatchQueue } = require('../lib/seller-dispatch-queue');

const rows = [
  { id: 'new', seller_id: 'seller-a', status: 'paid', test_mode: true, created_at: '2026-12-17T05:00:00Z' },
  { id: 'old', seller_id: 'seller-a', status: 'paid', test_mode: true, created_at: '2026-12-17T01:00:00Z' },
  { id: 'shipped', seller_id: 'seller-a', status: 'shipped', test_mode: true, created_at: '2026-12-17T00:00:00Z' },
  { id: 'other', seller_id: 'seller-b', status: 'paid', test_mode: true, created_at: '2026-12-17T00:00:00Z' },
  { id: 'live', seller_id: 'seller-a', status: 'paid', test_mode: false, created_at: '2026-12-17T00:00:00Z' }
];

test('counts only this seller test orders awaiting dispatch', () => {
  assert.equal(summarizeSellerDispatchQueue(rows, 'seller-a', Date.parse('2026-12-17T06:00:00Z')).count, 2);
});
test('prioritizes oldest paid order and calculates its age', () => {
  const result = summarizeSellerDispatchQueue(rows, 'seller-a', Date.parse('2026-12-17T06:00:00Z'));
  assert.equal(result.oldestOrderId, 'old');
  assert.equal(result.oldestAgeHours, 5);
  assert.deepEqual(result.orderIds, ['old', 'new']);
});
test('returns an empty safe summary for invalid or unmatched input', () => {
  assert.deepEqual(summarizeSellerDispatchQueue(rows, '', 0), { count: 0, oldestOrderId: null, oldestAgeHours: null, orderIds: [] });
  assert.equal(summarizeSellerDispatchQueue([], 'seller-a').count, 0);
});
test('ignores malformed dates and rows without identities', () => {
  const result = summarizeSellerDispatchQueue([{ seller_id: 'seller-a', status: 'paid', test_mode: true, created_at: 'bad' }], 'seller-a');
  assert.equal(result.count, 0);
});
