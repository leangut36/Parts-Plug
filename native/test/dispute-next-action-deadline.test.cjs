'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { disputeNextAction } = require('../lib/dispute-next-action');
const now = Date.parse('2026-12-24T20:00:00Z');
const base = { buyer_id: 'buyer-1', seller_id: 'seller-1', status: 'open' };

test('seller next action includes the persisted due-soon response SLA', () => {
  const result = disputeNextAction({ ...base, response_due_at: '2026-12-25T08:00:00Z' }, 'seller-1', now);
  assert.equal(result.action, 'respond');
  assert.equal(result.responseDeadline.kind, 'due_soon');
  assert.equal(result.responseDeadline.remainingHours, 12);
});
test('buyer sees the same overdue deadline without a fabricated resolution', () => {
  const result = disputeNextAction({ ...base, response_due_at: '2026-12-24T18:30:00Z' }, 'buyer-1', now);
  assert.equal(result.action, 'review_overdue');
  assert.equal(result.responseDeadline.kind, 'overdue');
  assert.equal(result.responseDeadline.remainingHours, 2);
});
test('closed and responded disputes have inactive SLA states', () => {
  assert.equal(disputeNextAction({ ...base, status: 'resolved' }, 'buyer-1', now).responseDeadline.kind, 'closed');
  assert.equal(disputeNextAction({ ...base, seller_responded_at: '2026-12-24T19:00:00Z' }, 'buyer-1', now).responseDeadline.kind, 'responded');
});
test('missing deadline remains unavailable rather than inventing an SLA', () => {
  assert.equal(disputeNextAction(base, 'seller-1', now).responseDeadline.kind, 'deadline_unavailable');
});
