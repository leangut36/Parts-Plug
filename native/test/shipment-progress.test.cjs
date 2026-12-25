'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { summarizeShipmentProgress } = require('../lib/shipment-progress');
const order = { id: 'o1', status: 'paid', created_at: '2026-12-17T10:00:00Z' };
const events = [
  { id: '1', order_id: 'o1', event_type: 'order_created', created_at: '2026-12-17T10:00:00Z' },
  { id: '2', order_id: 'o1', event_type: 'tracking_added', created_at: '2026-12-17T12:00:00Z' },
  { id: '3', order_id: 'o1', to_status: 'delivered', created_at: '2026-12-18T10:00:00Z' }
];
test('paid order shows placed only', () => {
  const result = summarizeShipmentProgress(order, events.slice(0, 1));
  assert.equal(result.currentStage, 'placed');
  assert.deepEqual(result.stages.map(s => s.complete), [true, false, false]);
});
test('tracking event advances shipment and preserves timestamps', () => {
  const result = summarizeShipmentProgress(order, events.slice(0, 2));
  assert.equal(result.currentStage, 'shipped');
  assert.equal(result.hasTracking, true);
  assert.equal(result.stages[1].timestamp, '2026-12-17T12:00:00.000Z');
});
test('delivery event completes all stages', () => {
  const result = summarizeShipmentProgress({ ...order, status: 'delivered' }, events);
  assert.deepEqual(result.stages.map(s => s.complete), [true, true, true]);
  assert.equal(result.currentStage, 'delivered');
});
test('ignores events belonging to another order and malformed timestamps', () => {
  const result = summarizeShipmentProgress(order, [
    ...events,
    { id: 'x', order_id: 'other', event_type: 'tracking_added', created_at: '2026-12-17T13:00:00Z' },
    { id: 'bad', order_id: 'o1', event_type: 'tracking_added', created_at: 'not-a-date' }
  ]);
  assert.equal(result.hasTracking, true);
  assert.equal(result.trackingEventId, '2');
});
test('cancelled and refunded orders do not show active progress', () => {
  for (const status of ['cancelled', 'refunded']) {
    const result = summarizeShipmentProgress({ ...order, status }, events);
    assert.equal(result.currentStage, status);
    assert.deepEqual(result.stages.map(s => s.complete), [false, false, false]);
    assert.equal(result.terminalStatus, status);
    assert.equal(result.hasTracking, false);
  }
});
test('invalid order returns null and invalid event collection is safe', () => {
  assert.equal(summarizeShipmentProgress(null, events), null);
  assert.equal(summarizeShipmentProgress(order, null).currentStage, 'placed');
});


test('tracking updates replace the original shipment event in progress summary', () => {
  const result = summarizeShipmentProgress(order, [
    { id: '1', order_id: 'o1', event_type: 'tracking_added', created_at: '2026-12-17T12:00:00Z' },
    { id: '2', order_id: 'o1', event_type: 'tracking_updated', created_at: '2026-12-17T14:00:00Z' }
  ]);
  assert.equal(result.currentStage, 'shipped');
  assert.equal(result.hasTracking, true);
  assert.equal(result.trackingEventId, '2');
  assert.equal(result.stages[1].timestamp, '2026-12-17T14:00:00.000Z');
});


test('future-dated shipment and delivery events cannot advance current progress', () => {
  const now = Date.parse('2026-12-19T12:00:00Z');
  const result = summarizeShipmentProgress(order, [
    { id: 'placed', order_id: 'o1', event_type: 'order_created', created_at: '2026-12-17T10:00:00Z' },
    { id: 'future-ship', order_id: 'o1', event_type: 'tracking_added', created_at: '2026-12-20T10:00:00Z' },
    { id: 'future-delivery', order_id: 'o1', to_status: 'delivered', created_at: '2026-12-21T10:00:00Z' }
  ], now);
  assert.equal(result.currentStage, 'placed');
  assert.equal(result.hasTracking, false);
  assert.equal(result.trackingEventId, null);
  assert.deepEqual(result.stages.map(stage => stage.complete), [true, false, false]);
  assert.equal(result.stages[1].timestamp, null);
  assert.equal(result.stages[2].timestamp, null);
});

test('keeps recorded shipment progress and ignores a later future correction', () => {
  const now = Date.parse('2026-12-19T12:00:00Z');
  const result = summarizeShipmentProgress(order, [
    { id: 'recorded', order_id: 'o1', event_type: 'tracking_added', created_at: '2026-12-18T10:00:00Z' },
    { id: 'future-correction', order_id: 'o1', event_type: 'tracking_updated', created_at: '2026-12-20T10:00:00Z' }
  ], now);
  assert.equal(result.currentStage, 'shipped');
  assert.equal(result.trackingEventId, 'recorded');
  assert.equal(result.stages[1].timestamp, '2026-12-18T10:00:00.000Z');
});


test('a shipped status event advances buyer progress even when no tracking number was supplied', () => {
  const result = summarizeShipmentProgress({ ...order, status: 'paid' }, [
    { id: 'placed', order_id: 'o1', event_type: 'order_created', created_at: '2026-12-17T10:00:00Z' },
    { id: 'ship-status', order_id: 'o1', event_type: 'shipped', created_at: '2026-12-17T13:00:00Z' }
  ], Date.parse('2026-12-18T10:00:00Z'));
  assert.equal(result.currentStage, 'shipped');
  assert.equal(result.hasTracking, false);
  assert.equal(result.trackingEventId, 'ship-status');
  assert.equal(result.stages[1].timestamp, '2026-12-17T13:00:00.000Z');
});

test('reports tracking availability only when shipment event has carrier and number', () => {
  const result = summarizeShipmentProgress(order, [
    { id: 'ship-status', order_id: 'o1', event_type: 'shipped', created_at: '2026-12-17T13:00:00Z' },
    { id: 'tracking', order_id: 'o1', event_type: 'tracking_added', carrier: 'UPS', tracking_number: '1Z999AA123', created_at: '2026-12-17T14:00:00Z' }
  ], Date.parse('2026-12-18T10:00:00Z'));
  assert.equal(result.currentStage, 'shipped');
  assert.equal(result.hasTracking, true);
  assert.equal(result.trackingEventId, 'tracking');
});

test('a delivered event type completes buyer progress without a to_status field', () => {
  const result = summarizeShipmentProgress(order, [
    { id: 'placed', order_id: 'o1', event_type: 'order_created', created_at: '2026-12-17T10:00:00Z' },
    { id: 'dispatch', order_id: 'o1', event_type: 'shipped', created_at: '2026-12-17T12:00:00Z' },
    { id: 'delivered', order_id: 'o1', event_type: 'delivered', created_at: '2026-12-18T10:00:00Z' }
  ], Date.parse('2026-12-19T12:00:00Z'));
  assert.equal(result.currentStage, 'delivered');
  assert.deepEqual(result.stages.map(stage => stage.complete), [true, true, true]);
  assert.equal(result.stages[2].timestamp, '2026-12-18T10:00:00.000Z');
});

test('warns when order row says delivered but the delivery audit event is missing', () => {
  const result = summarizeShipmentProgress({ ...order, status: 'delivered' }, events.slice(0, 2), Date.parse('2026-12-19T12:00:00Z'));
  assert.equal(result.currentStage, 'delivered');
  assert.equal(result.integrityWarnings[0].code, 'delivered_status_without_event');
});
test('warns when a delivery event exists but order status has not synchronized', () => {
  const result = summarizeShipmentProgress({ ...order, status: 'shipped' }, events, Date.parse('2026-12-19T12:00:00Z'));
  assert.equal(result.currentStage, 'delivered');
  assert.equal(result.integrityWarnings[0].code, 'delivery_event_status_mismatch');
});
test('warns when shipped status has no shipment activity event', () => {
  const result = summarizeShipmentProgress({ ...order, status: 'shipped' }, events.slice(0, 1), Date.parse('2026-12-19T12:00:00Z'));
  assert.equal(result.integrityWarnings[0].code, 'shipped_status_without_event');
});
test('does not flag consistent delivered records or terminal cancellation', () => {
  const delivered = summarizeShipmentProgress({ ...order, status: 'delivered' }, events, Date.parse('2026-12-19T12:00:00Z'));
  const cancelled = summarizeShipmentProgress({ ...order, status: 'cancelled' }, events, Date.parse('2026-12-19T12:00:00Z'));
  assert.deepEqual(delivered.integrityWarnings, []);
  assert.deepEqual(cancelled.integrityWarnings, []);
});
