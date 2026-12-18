'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { ATTENTION_AFTER_HOURS, summarizeSellerDispatchQueue } = require('../lib/seller-dispatch-queue');

const now = Date.parse('2026-12-17T06:00:00Z');
const rows = [
  { id: 'new', seller_id: 'seller-a', status: 'paid', test_mode: true, created_at: '2026-12-17T05:00:00Z' },
  { id: 'old', seller_id: 'seller-a', status: 'paid', test_mode: true, created_at: '2026-12-16T01:00:00Z' },
  { id: 'shipped', seller_id: 'seller-a', status: 'shipped', test_mode: true, created_at: '2026-12-16T00:00:00Z' },
  { id: 'other', seller_id: 'seller-b', status: 'paid', test_mode: true, created_at: '2026-12-16T00:00:00Z' },
  { id: 'live', seller_id: 'seller-a', status: 'paid', test_mode: false, created_at: '2026-12-16T00:00:00Z' }
];

test('counts only this seller test orders awaiting dispatch', () => {
  assert.equal(summarizeSellerDispatchQueue(rows, 'seller-a', now).count, 2);
});
test('prioritizes oldest paid order and calculates age', () => {
  const result = summarizeSellerDispatchQueue(rows, 'seller-a', now);
  assert.equal(result.oldestOrderId, 'old');
  assert.equal(result.oldestAgeHours, 29);
  assert.deepEqual(result.orderIds, ['old', 'new']);
});
test('flags dispatches waiting at least 24 hours without inventing an SLA', () => {
  const result = summarizeSellerDispatchQueue(rows, 'seller-a', now);
  assert.equal(ATTENTION_AFTER_HOURS, 24);
  assert.equal(result.attentionCount, 1);
});
test('does not count future timestamps as overdue', () => {
  const result = summarizeSellerDispatchQueue([{ id:'future', seller_id:'seller-a', status:'paid', test_mode:true, created_at:'2026-12-18T00:00:00Z' }], 'seller-a', now);
  assert.equal(result.attentionCount, 0);
  assert.equal(result.oldestAgeHours, 0);
});
test('returns safe empty summaries for invalid or unmatched input', () => {
  assert.deepEqual(summarizeSellerDispatchQueue(rows, '', now), { count:0, oldestOrderId:null, oldestAgeHours:null, orderIds:[], attentionCount:0 });
  assert.equal(summarizeSellerDispatchQueue([], 'seller-a', now).count, 0);
});
test('ignores malformed dates and rows without identities', () => {
  const result = summarizeSellerDispatchQueue([{ seller_id:'seller-a', status:'paid', test_mode:true, created_at:'bad' }], 'seller-a', now);
  assert.equal(result.count, 0);
});
