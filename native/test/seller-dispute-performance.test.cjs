'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { summarizeSellerDisputePerformance } = require('../lib/seller-dispute-performance');

const now = Date.parse('2026-12-23T12:00:00Z');

test('summarizes responded and awaiting cases for this seller only', () => {
  const result = summarizeSellerDisputePerformance([
    { order_id: 'a', status: 'open', created_at: '2026-12-23T08:00:00Z', seller_responded_at: '2026-12-23T10:00:00Z' },
    { order_id: 'b', status: 'reviewing', created_at: '2026-12-23T09:00:00Z' },
    { order_id: 'other', status: 'open', created_at: '2026-12-23T08:00:00Z' }
  ], ['a', 'b'], now);
  assert.equal(result.sampleSize, 2);
  assert.equal(result.respondedCount, 1);
  assert.equal(result.awaitingCount, 1);
  assert.equal(result.responseRate, 50);
  assert.equal(result.averageResponseHours, 2);
});

test('closed disputes are counted but do not distort open-case response rate', () => {
  const result = summarizeSellerDisputePerformance([
    { order_id: 'a', status: 'resolved', created_at: '2026-12-20T08:00:00Z' },
    { order_id: 'b', status: 'declined', created_at: '2026-12-20T08:00:00Z' },
    { order_id: 'c', status: 'open', created_at: '2026-12-23T08:00:00Z', seller_responded_at: '2026-12-23T09:00:00Z' }
  ], ['a', 'b', 'c'], now);
  assert.equal(result.closedCount, 2);
  assert.equal(result.sampleSize, 1);
  assert.equal(result.responseRate, 100);
});

test('invalid, future, and pre-opening responses are not treated as valid replies', () => {
  const result = summarizeSellerDisputePerformance([
    { order_id: 'a', status: 'open', created_at: '2026-12-23T08:00:00Z', seller_responded_at: 'invalid' },
    { order_id: 'b', status: 'open', created_at: '2026-12-23T08:00:00Z', seller_responded_at: '2026-12-23T13:00:00Z' },
    { order_id: 'c', status: 'open', created_at: '2026-12-23T10:00:00Z', seller_responded_at: '2026-12-23T09:00:00Z' }
  ], ['a', 'b', 'c'], now);
  assert.equal(result.respondedCount, 0);
  assert.equal(result.awaitingCount, 3);
  assert.equal(result.averageResponseHours, null);
});

test('empty and malformed inputs return safe zero-state summary', () => {
  const result = summarizeSellerDisputePerformance([null, {}, 'bad'], [], now);
  assert.equal(result.sampleSize, 0);
  assert.equal(result.responseRate, null);
  assert.equal(result.hasSample, false);
});

test('camel-case event fields are supported', () => {
  const result = summarizeSellerDisputePerformance([
    { orderId: 'a', status: 'open', createdAt: '2026-12-23T08:00:00Z', sellerRespondedAt: '2026-12-23T11:00:00Z' }
  ], ['a'], now);
  assert.equal(result.averageResponseHours, 3);
});

test('unknown statuses are excluded from all metrics', () => {
  const result = summarizeSellerDisputePerformance([
    { order_id: 'a', status: 'pending', created_at: '2026-12-23T08:00:00Z' }
  ], ['a'], now);
  assert.equal(result.sampleSize, 0);
  assert.equal(result.closedCount, 0);
});
