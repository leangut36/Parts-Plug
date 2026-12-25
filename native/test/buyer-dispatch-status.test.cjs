'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { buyerDispatchStatus } = require('../lib/buyer-dispatch-status');

const order = { id:'o1', status:'paid', testMode:true, createdAt:'2026-12-20T12:00:00Z' };
const event = (id, type, date, orderId='o1') => ({ id, order_id:orderId, event_type:type, created_at:date });
const now = Date.parse('2026-12-24T12:00:00Z');

test('shows remaining advertised handling window before dispatch', () => {
  const result = buyerDispatchStatus(order, 5, [], now);
  assert.equal(result.state, 'within_window');
  assert.equal(result.remainingHours, 24);
  assert.equal(result.dispatchedAt, null);
});
test('flags paid order after the seller handling deadline', () => {
  assert.equal(buyerDispatchStatus(order, 3, [], now).state, 'dispatch_overdue');
});
test('marks first dispatch within deadline as on time', () => {
  const result = buyerDispatchStatus(order, 3, [event('s1','tracking_added','2026-12-22T10:00:00Z')], now);
  assert.equal(result.state, 'dispatched_on_time');
  assert.equal(result.latenessHours, 0);
  assert.equal(result.dispatchedAt, '2026-12-22T10:00:00.000Z');
});
test('reports dispatch lateness against advertised deadline', () => {
  const result = buyerDispatchStatus(order, 2, [event('s1','shipped','2026-12-23T15:00:00Z')], now);
  assert.equal(result.state, 'dispatched_late');
  assert.equal(result.latenessHours, 27);
});
test('uses first dispatch rather than later tracking corrections', () => {
  const result = buyerDispatchStatus(order, 2, [
    event('late','tracking_updated','2026-12-24T10:00:00Z'),
    event('first','tracking_added','2026-12-22T10:00:00Z')
  ], now);
  assert.equal(result.state, 'dispatched_on_time');
  assert.equal(result.dispatchedAt, '2026-12-22T10:00:00.000Z');
});
test('ignores unrelated, malformed and future shipment events', () => {
  const result = buyerDispatchStatus(order, 2, [
    event('other','shipped','2026-12-21T10:00:00Z','o2'),
    event('bad','shipped','not-a-date'),
    event('future','shipped','2026-12-25T10:00:00Z')
  ], now);
  assert.equal(result.state, 'dispatch_overdue');
  assert.equal(result.dispatchedAt, null);
});
test('does not claim carrier delivery or tracking verification', () => {
  const result = buyerDispatchStatus(order, 2, [event('scan','delivered','2026-12-21T10:00:00Z')], now);
  assert.equal(result.state, 'dispatch_overdue');
});
test('fails closed for non-test orders and invalid seller promises', () => {
  assert.equal(buyerDispatchStatus({...order,testMode:false},2,[],now).state,'unavailable');
  assert.equal(buyerDispatchStatus(order,15,[],now).state,'unavailable');
});

test('keeps dispatch accountability visible after order becomes shipped', () => {
  const result = buyerDispatchStatus({...order,status:'shipped'}, 2, [
    event('s1','tracking_added','2026-12-23T15:00:00Z')
  ], now);
  assert.equal(result.state, 'dispatched_late');
  assert.equal(result.latenessHours, 27);
});
test('keeps on-time dispatch outcome visible after delivery confirmation', () => {
  const result = buyerDispatchStatus({...order,status:'delivered'}, 2, [
    event('s1','shipped','2026-12-22T11:59:00Z')
  ], now);
  assert.equal(result.state, 'dispatched_on_time');
  assert.equal(result.latenessHours, 0);
});
test('does not calculate a promise for cancelled or refunded orders', () => {
  assert.equal(buyerDispatchStatus({...order,status:'cancelled'},2,[],now).state,'unavailable');
  assert.equal(buyerDispatchStatus({...order,status:'refunded'},2,[],now).state,'unavailable');
});

test('uses immutable order-time handling promise instead of a seller profile edit', () => {
  const orderWithSnapshot = { ...order, promisedHandlingDays: 2 };
  const result = buyerDispatchStatus(orderWithSnapshot, 5, [], now);
  assert.equal(result.state, 'dispatch_overdue');
  assert.equal(result.dueAt, '2026-12-22T12:00:00.000Z');
});
test('accepts database snake_case handling promise snapshot', () => {
  const result = buyerDispatchStatus({ ...order, promised_handling_days: 4 }, 2, [], now);
  assert.equal(result.state, 'dispatch_overdue');
  assert.equal(result.dueAt, '2026-12-24T12:00:00.000Z');
});
