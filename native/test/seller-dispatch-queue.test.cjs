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
const now = Date.parse('2026-12-17T06:00:00Z');
const afterSla = Date.parse('2026-12-17T07:00:00Z');

test('counts only this seller test orders awaiting dispatch', () => {
  assert.equal(summarizeSellerDispatchQueue(rows, 'seller-a', now).count, 2);
});
test('prioritizes oldest paid order and calculates its age', () => {
  const result = summarizeSellerDispatchQueue(rows, 'seller-a', now);
  assert.equal(result.oldestOrderId, 'old');
  assert.equal(result.oldestAgeHours, 5);
  assert.deepEqual(result.orderIds, ['old', 'new']);
});
test('dispatch attention follows seller handling-time SLA rather than a fixed 24 hours', () => {
  const created = '2026-12-14T06:00:00Z';
  const queue = [{ id: 'sla', seller_id: 'seller-a', status: 'paid', test_mode: true, created_at: created }];
  assert.equal(summarizeSellerDispatchQueue(queue, 'seller-a', afterSla, 4).attentionCount, 0);
  const overdue = summarizeSellerDispatchQueue(queue, 'seller-a', afterSla, 3);
  assert.equal(overdue.attentionCount, 1);
  assert.equal(overdue.oldestDueAt, '2026-12-17T06:00:00.000Z');
  assert.equal(overdue.oldestOverdueHours, 1);
});
test('excludes future-created orders and handles invalid handling preferences safely', () => {
  const queue = [{ id: 'future', seller_id: 'seller-a', status: 'paid', test_mode: true, created_at: '2026-12-18T06:00:00Z' }];
  assert.equal(summarizeSellerDispatchQueue(queue, 'seller-a', now).count, 0);
  assert.equal(summarizeSellerDispatchQueue(rows, 'seller-a', now, 99).attentionCount, 0);
});
test('returns a complete safe summary for invalid or unmatched input', () => {
  assert.deepEqual(summarizeSellerDispatchQueue(rows, '', 0), {
    count: 0, oldestOrderId: null, oldestAgeHours: null, orderIds: [],
    attentionCount: 0, oldestDueAt: null, oldestOverdueHours: null
  });
  assert.equal(summarizeSellerDispatchQueue([], 'seller-a').count, 0);
});
test('ignores malformed dates and rows without identities', () => {
  const result = summarizeSellerDispatchQueue([{ seller_id: 'seller-a', status: 'paid', test_mode: true, created_at: 'bad' }], 'seller-a');
  assert.equal(result.count, 0);
});
