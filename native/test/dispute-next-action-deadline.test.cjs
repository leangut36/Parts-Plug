'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { disputeNextAction } = require('../lib/dispute-next-action');
const { normalizeDispute } = require('../lib/disputes');
const now = Date.parse('2026-12-24T20:00:00Z');
const base = { buyer_id: 'buyer-1', seller_id: 'seller-1', status: 'open' };

test('seller next action includes persisted due-soon response SLA in visible detail', () => {
  const result = disputeNextAction({ ...base, response_due_at: '2026-12-25T08:00:00Z' }, 'seller-1', now);
  assert.equal(result.action, 'respond');
  assert.equal(result.responseDeadline.kind, 'due_soon');
  assert.equal(result.responseDeadline.remainingHours, 12);
  assert.match(result.detail, /Response target:/);
  assert.match(result.detail, /12 hour\(s\) remaining/);
});
test('buyer sees overdue deadline without fabricated resolution', () => {
  const result = disputeNextAction({ ...base, response_due_at: '2026-12-24T18:30:00Z' }, 'buyer-1', now);
  assert.equal(result.action, 'review_overdue');
  assert.equal(result.responseDeadline.kind, 'overdue');
  assert.equal(result.responseDeadline.remainingHours, 2);
  assert.match(result.detail, /2 hour\(s\) overdue/);
});
test('closed and responded disputes do not show active response countdowns', () => {
  assert.equal(disputeNextAction({ ...base, status: 'resolved' }, 'buyer-1', now).responseDeadline.kind, 'closed');
  assert.equal(disputeNextAction({ ...base, seller_responded_at: '2026-12-24T19:00:00Z' }, 'buyer-1', now).responseDeadline.kind, 'responded');
});
test('missing deadline remains explicitly unavailable', () => {
  const result = disputeNextAction(base, 'seller-1', now);
  assert.equal(result.responseDeadline.kind, 'deadline_unavailable');
  assert.match(result.detail, /has not been recorded/);
});
test('participant authorization remains enforced', () => {
  assert.equal(disputeNextAction({ ...base, response_due_at: '2026-12-25T08:00:00Z' }, 'stranger', now), null);
});
test('dispute normalization preserves persisted response SLA fields', () => {
  const row = normalizeDispute({ order_id: 'order-1', reason: 'not_received', details: 'Package has not arrived', status: 'open', created_at: '2026-12-24T00:00:00Z', response_due_at: '2026-12-26T00:00:00Z', seller_responded_at: null });
  assert.equal(row.responseDueAt, '2026-12-26T00:00:00Z');
  assert.equal(row.sellerRespondedAt, null);
});
