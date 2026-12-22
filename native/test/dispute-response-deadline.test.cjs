'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { disputeResponseDeadline, summarizeDisputeResponseDeadlines } = require('../lib/dispute-response-deadline');
const NOW = Date.parse('2026-12-20T12:00:00Z');

test('classifies a persisted deadline more than 24 hours away as on time', () => {
  assert.equal(disputeResponseDeadline({ status: 'open', response_due_at: '2026-12-22T12:00:00Z' }, NOW).kind, 'on_time');
});
test('classifies deadlines within 24 hours as due soon', () => {
  const state = disputeResponseDeadline({ status: 'open', response_due_at: '2026-12-21T00:00:00Z' }, NOW);
  assert.equal(state.kind, 'due_soon');
  assert.equal(state.remainingHours, 12);
});
test('classifies past deadlines as overdue and rounds hours upward', () => {
  const state = disputeResponseDeadline({ status: 'open', response_due_at: '2026-12-20T10:30:00Z' }, NOW);
  assert.equal(state.kind, 'overdue');
  assert.equal(state.remainingHours, 2);
});
test('a seller response takes precedence over an unexpired deadline', () => {
  assert.equal(disputeResponseDeadline({ status: 'reviewing', seller_responded_at: '2026-12-20T11:00:00Z', response_due_at: '2026-12-22T12:00:00Z' }, NOW).kind, 'responded');
});
test('closed disputes do not show an active response deadline', () => {
  assert.equal(disputeResponseDeadline({ status: 'resolved', response_due_at: '2026-12-19T00:00:00Z' }, NOW).kind, 'closed');
});
test('missing or invalid persisted deadlines are not replaced with an invented SLA', () => {
  assert.equal(disputeResponseDeadline({ status: 'open' }, NOW).kind, 'deadline_unavailable');
  assert.equal(disputeResponseDeadline({ status: 'open', response_due_at: 'bad-date' }, NOW).kind, 'deadline_unavailable');
});
test('supports camel-case deadline fields and validates the clock', () => {
  assert.equal(disputeResponseDeadline({ status: 'open', responseDueAt: '2026-12-21T12:00:00Z' }, NOW).kind, 'due_soon');
  assert.throws(() => disputeResponseDeadline({ status: 'open', response_due_at: '2026-12-21T12:00:00Z' }, 'bad'), /valid timestamp/);
});
test('summary prioritizes overdue disputes and counts every state', () => {
  const summary = summarizeDisputeResponseDeadlines([
    { id: 'closed', status: 'resolved' },
    { id: 'soon', status: 'open', response_due_at: '2026-12-21T00:00:00Z' },
    { id: 'late', status: 'open', response_due_at: '2026-12-20T10:00:00Z' },
    { id: 'missing', status: 'open' }
  ], NOW);
  assert.equal(summary.total, 4);
  assert.equal(summary.counts.overdue, 1);
  assert.equal(summary.counts.due_soon, 1);
  assert.equal(summary.counts.closed, 1);
  assert.deepEqual(summary.results.map(row => row.dispute.id), ['late', 'soon', 'missing', 'closed']);
});
test('unknown dispute states never receive an active response deadline', () => {
  const result = disputeResponseDeadline({ status: 'escalating', response_due_at: '2026-12-22T12:00:00Z' }, NOW);
  assert.equal(result.kind, 'unsupported_status');
  assert.equal(result.deadline, null);
});
test('deadline summaries count and deprioritize unsupported dispute states', () => {
  const summary = summarizeDisputeResponseDeadlines([
    { id: 'unknown', status: 'escalating', response_due_at: '2026-12-21T00:00:00Z' },
    { id: 'active', status: 'open', response_due_at: '2026-12-21T00:00:00Z' }
  ], NOW);
  assert.equal(summary.counts.unsupported_status, 1);
  assert.deepEqual(summary.results.map(row => row.dispute.id), ['active', 'unknown']);
});

test('deadline classification normalizes status casing and whitespace', () => {
  assert.equal(disputeResponseDeadline({ status: ' OPEN ', response_due_at: '2026-12-22T12:00:00Z' }, NOW).kind, 'on_time');
  assert.equal(disputeResponseDeadline({ status: ' RESOLVED ', response_due_at: '2026-12-19T00:00:00Z' }, NOW).kind, 'closed');
});
