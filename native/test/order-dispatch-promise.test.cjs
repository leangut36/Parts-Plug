'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { orderDispatchPromise } = require('../lib/order-dispatch-promise');
const now = Date.parse('2026-12-19T12:00:00Z');
const order = { id: 'o1', status: 'paid', testMode: true, createdAt: '2026-12-18T12:00:00Z' };

test('calculates a buyer-visible dispatch deadline from seller handling days', () => {
  assert.deepEqual(orderDispatchPromise(order, 3, now), {
    state: 'within_window', dueAt: '2026-12-21T12:00:00.000Z', remainingHours: 48
  });
});
test('marks an order overdue at or after its seller handling deadline', () => {
  const result = orderDispatchPromise(order, 1, now);
  assert.equal(result.state, 'dispatch_overdue');
  assert.equal(result.remainingHours, 0);
});
test('rounds a partial remaining hour upward', () => {
  const result = orderDispatchPromise(order, 2, now + 23 * 3600000 + 1);
  assert.equal(result.state, 'within_window');
  assert.equal(result.remainingHours, 1);
});
test('fails closed for non-test, non-paid, future or malformed orders', () => {
  assert.equal(orderDispatchPromise({ ...order, testMode: false }, 3, now).state, 'unavailable');
  assert.equal(orderDispatchPromise({ ...order, status: 'shipped' }, 3, now).state, 'unavailable');
  assert.equal(orderDispatchPromise({ ...order, createdAt: 'bad' }, 3, now).state, 'unavailable');
  assert.equal(orderDispatchPromise({ ...order, createdAt: '2026-12-20T00:00:00Z' }, 3, now).state, 'unavailable');
});
test('rejects invalid seller handling preferences', () => {
  for (const days of [0, 15, 1.5, 'unknown', null]) {
    assert.equal(orderDispatchPromise(order, days, now).state, 'unavailable');
  }
});

test('treats the exact advertised deadline as overdue', () => {
  const result = orderDispatchPromise(order, 2, Date.parse('2026-12-20T12:00:00Z'));
  assert.equal(result.state, 'dispatch_overdue');
  assert.equal(result.remainingHours, 0);
});
test('reports elapsed hours after the seller promise expires', () => {
  const result = orderDispatchPromise(order, 1, Date.parse('2026-12-20T15:01:00Z'));
  assert.equal(result.state, 'dispatch_overdue');
  assert.equal(result.remainingHours, 3);
});
