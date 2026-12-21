'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { sellerDispatchEstimate } = require('../lib/seller-dispatch-estimate');

test('calculates a deterministic calendar-day dispatch deadline', () => {
  const result = sellerDispatchEstimate({ handling_days: 3 }, new Date('2026-12-21T23:30:00Z'));
  assert.deepEqual(result, {
    handlingDays: 3,
    dispatchBy: '2026-12-24',
    label: 'Typically dispatches within 3 calendar days'
  });
});

test('accepts the one-day and fourteen-day profile boundaries', () => {
  assert.equal(sellerDispatchEstimate({ handlingDays: 1 }, '2026-12-21').dispatchBy, '2026-12-22');
  assert.equal(sellerDispatchEstimate({ handlingDays: 14 }, '2026-12-21').dispatchBy, '2027-01-04');
});

test('rejects invalid handling times and invalid dates', () => {
  for (const days of [0, -1, 15, 1.5, 'soon', null]) {
    assert.equal(sellerDispatchEstimate({ handling_days: days }, '2026-12-21'), null);
  }
  assert.equal(sellerDispatchEstimate({ handling_days: 3 }, 'not-a-date'), null);
});
