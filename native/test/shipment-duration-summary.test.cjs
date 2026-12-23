'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { summarizeShipmentDurations } = require('../lib/shipment-duration-summary');

const order = { id: 'o1', status: 'delivered' };
const events = [
  { id: '1', order_id: 'o1', event_type: 'order_created', created_at: '2026-12-20T08:00:00Z' },
  { id: '2', order_id: 'o1', event_type: 'tracking_added', to_status: 'shipped', created_at: '2026-12-21T08:00:00Z' },
  { id: '3', order_id: 'o1', event_type: 'delivery_confirmed', to_status: 'delivered', created_at: '2026-12-23T08:00:00Z' }
];
const now = Date.parse('2026-12-24T08:00:00Z');

test('calculates dispatch, transit and total elapsed time from recorded checkpoints', () => {
  const result = summarizeShipmentDurations(order, events, now);
  assert.equal(result.dispatchHours, 24);
  assert.equal(result.transitHours, 48);
  assert.equal(result.totalHours, 72);
  assert.equal(result.completed, true);
});
test('ignores events for other orders and future or malformed timestamps', () => {
  const result = summarizeShipmentDurations(order, [...events,
    { id: 'x', order_id: 'other', event_type: 'tracking_added', created_at: '2026-12-20T09:00:00Z' },
    { id: 'future', order_id: 'o1', event_type: 'delivery_confirmed', created_at: '2026-12-30T09:00:00Z' },
    { id: 'bad', order_id: 'o1', event_type: 'tracking_added', created_at: 'invalid' }
  ], now);
  assert.equal(result.checkpointCount, 3);
  assert.equal(result.totalHours, 72);
});
test('does not invent durations when a checkpoint is missing', () => {
  const result = summarizeShipmentDurations(order, events.slice(0, 1), now);
  assert.equal(result.dispatchHours, null);
  assert.equal(result.transitHours, null);
  assert.equal(result.totalHours, null);
  assert.equal(result.completed, false);
});
test('cancelled and refunded orders do not show active duration metrics', () => {
  for (const status of ['cancelled', 'refunded']) {
    const result = summarizeShipmentDurations({ id: 'o1', status }, events, now);
    assert.equal(result.dispatchHours, null);
    assert.equal(result.transitHours, null);
    assert.equal(result.totalHours, null);
  }
});
test('invalid order and clock return null', () => {
  assert.equal(summarizeShipmentDurations(null, events, now), null);
  assert.equal(summarizeShipmentDurations(order, events, NaN), null);
});
