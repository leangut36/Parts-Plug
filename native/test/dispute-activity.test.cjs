'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { buildDisputeActivity } = require('../lib/dispute-activity');

test('merges opening, notes, evidence, first response and resolution chronologically', () => {
  const result = buildDisputeActivity({
    orderId: 'order-1', details: 'Package did not arrive', createdAt: '2026-12-20T10:00:00Z',
    sellerRespondedAt: '2026-12-21T10:00:00Z', status: 'resolved',
    resolutionNote: 'Carrier proof reviewed', resolvedAt: '2026-12-22T10:00:00Z'
  }, [{ id: 'n1', order_id: 'order-1', body: 'I am checking', created_at: '2026-12-20T12:00:00Z' }],
  [{ id: 'e1', order_id: 'order-1', mime_type: 'image/jpeg', size_bytes: 2048, created_at: '2026-12-20T11:00:00Z' }]);
  assert.deepEqual(result.map(x => x.type), ['opened', 'evidence', 'response', 'seller_response', 'resolution']);
  assert.equal(result[1].body, 'image/jpeg · 2 KB');
  assert.equal(result.at(-1).actor, 'Moderator');
});

test('does not leak activity belonging to another order', () => {
  const result = buildDisputeActivity({ order_id: 'a', created_at: '2026-12-20T10:00:00Z' },
    [{ id: 'n', order_id: 'b', created_at: '2026-12-20T11:00:00Z' }],
    [{ id: 'e', order_id: 'b', created_at: '2026-12-20T12:00:00Z' }]);
  assert.equal(result.length, 1);
});

test('ignores malformed timestamps and invalid records', () => {
  const result = buildDisputeActivity({ orderId: 'a', createdAt: 'bad' },
    [{ id: 'x', order_id: 'a', created_at: 'bad' }, null],
    [{ id: 'y', order_id: 'a', created_at: '2026-12-20T12:00:00Z' }]);
  assert.deepEqual(result.map(x => x.type), ['evidence']);
});

test('returns an empty list for missing or malformed disputes', () => {
  assert.deepEqual(buildDisputeActivity(null), []);
  assert.deepEqual(buildDisputeActivity({ orderId: '' }), []);
});
