'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { orderProgress } = require('../lib/order-progress');

test('paid order shows payment complete and dispatch pending', () => {
  const result = orderProgress('paid');
  assert.equal(result.known, true);
  assert.equal(result.current, 'Payment confirmed');
  assert.deepEqual(result.steps.map(step => step.state), ['current', 'upcoming', 'upcoming']);
});

test('shipped order marks payment complete and carrier handoff current', () => {
  const result = orderProgress('shipped');
  assert.deepEqual(result.steps.map(step => step.state), ['complete', 'current', 'upcoming']);
  assert.equal(result.current, 'Handed to carrier');
});

test('delivered order completes all recorded milestones', () => {
  const result = orderProgress('delivered');
  assert.deepEqual(result.steps.map(step => step.state), ['complete', 'complete', 'current']);
});

test('cancelled orders are terminal and do not imply shipment or delivery', () => {
  const result = orderProgress('cancelled');
  assert.equal(result.known, true);
  assert.equal(result.terminal, true);
  assert.equal(result.current, 'Order cancelled');
  assert.deepEqual(result.steps.map(step => step.state), ['stopped', 'stopped', 'stopped']);
});

test('refunded test orders are terminal and clearly labelled as test records', () => {
  const result = orderProgress('refunded');
  assert.equal(result.known, true);
  assert.equal(result.terminal, true);
  assert.equal(result.current, 'Test refund recorded');
  assert.deepEqual(result.steps.map(step => step.state), ['stopped', 'stopped', 'stopped']);
});

test('unknown statuses remain unavailable and are not treated as terminal', () => {
  for (const status of ['', null, 'returned', 'in_transit']) {
    const result = orderProgress(status);
    assert.equal(result.known, false);
    assert.equal(result.terminal, false);
    assert.equal(result.steps.every(step => step.state === 'upcoming'), true);
  }
});

test('status matching is case-insensitive', () => {
  assert.equal(orderProgress('SHIPPED').currentIndex, 1);
  assert.equal(orderProgress('CANCELLED').current, 'Order cancelled');
});
