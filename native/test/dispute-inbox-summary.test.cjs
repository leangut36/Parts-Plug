'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { summarizeDisputeInbox } = require('../lib/dispute-inbox-summary');
const now = Date.parse('2026-12-23T15:00:00Z');
const cases = [
  { id:'1', buyer_id:'buyer', seller_id:'seller', status:'open', response_due_at:'2026-12-23T14:00:00Z' },
  { id:'2', buyer_id:'buyer', seller_id:'seller', status:'reviewing', response_due_at:'2026-12-24T14:00:00Z' },
  { id:'3', buyer_id:'buyer', seller_id:'seller', status:'resolved' },
  { id:'4', buyer_id:'other', seller_id:'elsewhere', status:'open' }
];
test('seller inbox separates overdue response work from waiting cases', () => {
  assert.deepEqual(summarizeDisputeInbox(cases, 'seller', now), { total:2, overdue:1, needsMyResponse:2, waitingOnOtherParty:0, closed:1 });
});
test('buyer inbox identifies overdue seller response without assigning seller work to buyer', () => {
  assert.deepEqual(summarizeDisputeInbox(cases, 'buyer', now), { total:2, overdue:1, needsMyResponse:0, waitingOnOtherParty:2, closed:1 });
});
test('seller response moves the case to review rather than response-needed', () => {
  const responded = [{ ...cases[1], seller_responded_at:'2026-12-23T14:30:00Z' }];
  assert.deepEqual(summarizeDisputeInbox(responded, 'buyer', now), { total:1, overdue:0, needsMyResponse:0, waitingOnOtherParty:1, closed:0 });
});
test('invalid input and unrelated disputes are safely ignored', () => {
  assert.deepEqual(summarizeDisputeInbox(null, 'seller', now), { total:0, overdue:0, needsMyResponse:0, waitingOnOtherParty:0, closed:0 });
  assert.deepEqual(summarizeDisputeInbox(cases, '', now), { total:0, overdue:0, needsMyResponse:0, waitingOnOtherParty:0, closed:0 });
});
