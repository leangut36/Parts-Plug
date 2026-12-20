'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { disputeNextAction } = require('../lib/dispute-next-action');

const base = { buyer_id: 'buyer-1', seller_id: 'seller-1', status: 'open' };

test('seller receives a concrete response action for an open case', () => {
  const result = disputeNextAction(base, 'seller-1');
  assert.equal(result.action, 'respond');
  assert.equal(result.state, 'awaiting_seller');
});
test('buyer is told to preserve records while awaiting seller', () => {
  const result = disputeNextAction(base, 'buyer-1');
  assert.equal(result.action, 'wait_or_add_evidence');
  assert.match(result.detail, /delivery/);
});
test('buyer is prompted to review a valid seller response', () => {
  const result = disputeNextAction({ ...base, status: 'reviewing', seller_responded_at: '2026-12-20T10:00:00Z' }, 'buyer-1');
  assert.equal(result.action, 'review_response');
});
test('seller is told the response was recorded after responding', () => {
  const result = disputeNextAction({ ...base, status: 'reviewing', seller_responded_at: '2026-12-20T10:00:00Z' }, 'seller-1');
  assert.equal(result.action, 'await_buyer');
});
test('closed cases do not invite further action', () => {
  assert.equal(disputeNextAction({ ...base, status: 'resolved' }, 'buyer-1').action, 'none');
});
test('unrelated viewers cannot inspect a dispute action', () => {
  assert.equal(disputeNextAction(base, 'stranger'), null);
});
test('invalid response timestamp does not count as a seller response', () => {
  const result = disputeNextAction({ ...base, seller_responded_at: 'invalid' }, 'buyer-1');
  assert.equal(result.state, 'awaiting_seller');
});
test('unknown states and malformed inputs fail closed', () => {
  assert.equal(disputeNextAction({ ...base, status: 'mystery' }, 'buyer-1'), null);
  assert.equal(disputeNextAction(null, 'buyer-1'), null);
  assert.equal(disputeNextAction(base, ''), null);
});
