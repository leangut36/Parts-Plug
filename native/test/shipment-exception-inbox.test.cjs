'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { summarizeShipmentExceptions } = require('../lib/shipment-exception-inbox');
const now = Date.parse('2026-12-23T12:00:00Z');
const order = (id, extra = {}) => ({ id, role: 'seller', sellerId: 'u1', buyerId: 'b1', status: 'shipped', testMode: true, ...extra });
const event = (id, type, date, extra = {}) => ({ order_id: id, event_type: type, created_at: date, ...extra });

test('classifies overdue dispatch, integrity, stale carrier and missing tracking', () => {
  const orders = [
    order('dispatch', { status: 'paid', dispatchPromise: { state: 'dispatch_overdue', remainingHours: 8 } }),
    order('integrity', { trackingNumber: 'ABC12345678', carrier: 'UPS' }),
    order('stale'),
    order('missing')
  ];
  const events = [
    event('integrity', 'tracking_added', '2026-12-20T00:00:00Z', { carrier: 'FedEx', tracking_number: 'OTHER123456' }),
    event('stale', 'tracking_added', '2026-12-19T00:00:00Z')
  ];
  const result = summarizeShipmentExceptions(orders, events, 'u1', now);
  assert.equal(result.total, 4);
  assert.equal(result.dispatchOverdue, 1);
  assert.equal(result.trackingIntegrity, 1);
  assert.equal(result.carrierFollowUp, 1);
  assert.equal(result.trackingMissing, 1);
  assert.deepEqual(result.items.map(item => item.kind), ['dispatch_overdue', 'tracking_integrity', 'carrier_follow_up', 'tracking_missing']);
});

test('excludes other accounts, live orders, terminal orders and duplicate IDs', () => {
  const result = summarizeShipmentExceptions([
    order('mine', { status: 'paid', dispatchPromise: { state: 'dispatch_overdue', remainingHours: 2 } }),
    order('other', { sellerId: 'other', status: 'paid', dispatchPromise: { state: 'dispatch_overdue', remainingHours: 2 } }),
    order('live', { testMode: false, status: 'paid', dispatchPromise: { state: 'dispatch_overdue', remainingHours: 2 } }),
    order('done', { status: 'delivered', dispatchPromise: { state: 'dispatch_overdue', remainingHours: 2 } }),
    order('mine', { status: 'paid', dispatchPromise: { state: 'dispatch_overdue', remainingHours: 2 } })
  ], [], 'u1', now);
  assert.equal(result.total, 1);
  assert.equal(result.items[0].orderId, 'mine');
});

test('buyers see overdue dispatch on their own purchase', () => {
  const result = summarizeShipmentExceptions([order('buy', { role: 'buyer', buyerId: 'u1', sellerId: 'seller', status: 'paid', dispatchPromise: { state: 'dispatch_overdue', remainingHours: 4 } })], [], 'u1', now);
  assert.equal(result.total, 1);
  assert.equal(result.items[0].role, 'buyer');
});

test('ignores future shipment events and returns safe empty summaries for invalid input', () => {
  const result = summarizeShipmentExceptions([order('future')], [event('future', 'tracking_added', '2026-12-24T00:00:00Z')], 'u1', now);
  assert.equal(result.total, 1);
  assert.equal(result.items[0].kind, 'tracking_integrity');
  assert.deepEqual(summarizeShipmentExceptions(null, [], 'u1', now).items, []);
  assert.equal(summarizeShipmentExceptions([], [], '', now).total, 0);
});

test('orders with current tracking activity are not escalated', () => {
  const result = summarizeShipmentExceptions([order('fresh')], [event('fresh', 'tracking_added', '2026-12-23T10:00:00Z')], 'u1', now);
  assert.equal(result.total, 0);
});
