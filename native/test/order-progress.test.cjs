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

test('unknown and terminal statuses never pretend to be delivered', () => {
  for (const status of ['cancelled', 'refunded', '', null]) {
    const result = orderProgress(status);
    assert.equal(result.known, false);
    assert.equal(result.steps.every(step => step.state === 'upcoming'), true);
  }
});

test('status matching is case-insensitive', () => {
  assert.equal(orderProgress('SHIPPED').currentIndex, 1);
});
