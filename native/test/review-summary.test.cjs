'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { summarizeSellerReviews } = require('../lib/review-summary');

test('builds a seller rating average and five-star distribution', () => {
  const summary = summarizeSellerReviews([
    { order_id: 'a', rating: 5, body: 'Excellent part' },
    { order_id: 'b', rating: 3, body: 'Good enough' },
    { order_id: 'c', rating: 4, body: 'As described' }
  ]);
  assert.equal(summary.count, 3);
  assert.equal(summary.average, 4);
  assert.deepEqual(summary.distribution, { 1: 0, 2: 0, 3: 1, 4: 1, 5: 1 });
});

test('deduplicates order reviews and keeps the newest valid record', () => {
  const summary = summarizeSellerReviews([
    { order_id: 'a', rating: 3, body: 'Older review', created_at: '2026-01-01T00:00:00Z' },
    { order_id: 'a', rating: 5, body: 'Updated review', created_at: '2026-02-01T00:00:00Z' }
  ]);
  assert.equal(summary.count, 1);
  assert.equal(summary.average, 5);
  assert.equal(summary.recent[0].body, 'Updated review');
});

test('ignores malformed rows and handles empty or non-array data', () => {
  assert.equal(summarizeSellerReviews([null, {}, { order_id: 'x', rating: 8 }]).count, 0);
  assert.equal(summarizeSellerReviews(null).average, null);
});

test('limits recent reviews and orders them newest first', () => {
  const rows = [1, 2, 3].map(day => ({
    order_id: String(day), rating: day + 2, body: 'Helpful review',
    created_at: `2026-01-0${day}T00:00:00Z`
  }));
  const summary = summarizeSellerReviews(rows, 2);
  assert.equal(summary.recent.length, 2);
  assert.equal(summary.recent[0].orderId, '3');
});
