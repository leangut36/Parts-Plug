'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { summarizeDispatchOutcome } = require('../lib/dispatch-outcome');
const now = Date.parse('2026-12-24T12:00:00Z');
const order = { id: 'order-1', status: 'paid', testMode: true, createdAt: '2026-12-22T12:00:00Z' };
const event = (id, order_id, event_type, created_at) => ({ id, order_id, event_type, created_at });

test('shows remaining advertised handling window before dispatch', () => {
  const result = summarizeDispatchOutcome(order, [], 3, now);
  assert.equal(result.state, 'awaiting_dispatch');
  assert.equal(result.remainingHours, 24);
});
test('flags a missed dispatch deadline without inventing a delivery ETA', () => {
  const result = summarizeDispatchOutcome(order, [], 1, now);
  assert.equal(result.state, 'dispatch_overdue');
  assert.match(result.detail, /no dispatch event is recorded/);
  assert.doesNotMatch(result.detail, /delivery estimate/i);
});
test('records dispatch on time at the exact deadline', () => {
  const result = summarizeDispatchOutcome(order, [event('1','order-1','shipped','2026-12-23T12:00:00Z')], 1, now);
  assert.equal(result.state, 'dispatched_on_time');
});
test('marks dispatch late and calculates elapsed hours', () => {
  const result = summarizeDispatchOutcome(order, [event('1','order-1','tracking_added','2026-12-23T15:01:00Z')], 1, now);
  assert.equal(result.state, 'dispatched_late');
  assert.equal(result.lateHours, 4);
});
test('ignores other orders, malformed events, and future events', () => {
  const result = summarizeDispatchOutcome(order, [
    event('1','other','shipped','2026-12-22T13:00:00Z'),
    event('2','order-1','shipped','bad'),
    event('3','order-1','shipped','2026-12-25T13:00:00Z')
  ], 1, now);
  assert.equal(result.state, 'dispatch_overdue');
});
test('fails closed for live orders, terminal orders, invalid preferences and future orders', () => {
  assert.equal(summarizeDispatchOutcome({...order,testMode:false},[],2,now).state,'unavailable');
  assert.equal(summarizeDispatchOutcome({...order,status:'refunded'},[],2,now).state,'unavailable');
  assert.equal(summarizeDispatchOutcome(order,[],15,now).state,'unavailable');
  assert.equal(summarizeDispatchOutcome({...order,createdAt:'2026-12-25T00:00:00Z'},[],2,now).state,'unavailable');
});
