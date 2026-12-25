'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { summarizeDisputeTiming } = require('../lib/dispute-activity');
const opened = '2026-12-20T10:00:00Z';

test('reports a response target met and response latency', () => {
  const result = summarizeDisputeTiming({ created_at: opened, response_due_at: '2026-12-22T10:00:00Z', seller_responded_at: '2026-12-21T10:30:00Z' });
  assert.equal(result.responseTarget, 'met');
  assert.equal(result.responseMinutes, 1470);
});

test('reports a missed target when the first response is after deadline', () => {
  const result = summarizeDisputeTiming({ created_at: opened, response_due_at: '2026-12-21T10:00:00Z', seller_responded_at: '2026-12-21T11:00:00Z' });
  assert.equal(result.responseTarget, 'missed');
});

test('reports overdue only while no seller response exists', () => {
  const result = summarizeDisputeTiming({ created_at: opened, response_due_at: '2026-12-21T10:00:00Z' }, Date.parse('2026-12-22T10:00:00Z'));
  assert.equal(result.responseTarget, 'overdue');
});

test('keeps an unexpired response target open', () => {
  const result = summarizeDisputeTiming({ created_at: opened, response_due_at: '2026-12-22T10:00:00Z' }, Date.parse('2026-12-21T10:00:00Z'));
  assert.equal(result.responseTarget, 'open');
});

test('reports resolution duration independently of seller response', () => {
  const result = summarizeDisputeTiming({ created_at: opened, resolved_at: '2026-12-21T10:00:00Z', status: 'resolved' });
  assert.equal(result.resolutionMinutes, 1440);
  assert.equal(result.responseTarget, 'unavailable');
});

test('rejects malformed dates and negative event durations', () => {
  assert.equal(summarizeDisputeTiming({ created_at: 'bad' }), null);
  const result = summarizeDisputeTiming({ created_at: opened, seller_responded_at: '2026-12-19T10:00:00Z' });
  assert.equal(result.responseMinutes, null);
});
