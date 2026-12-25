'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { buildOrderTimeline, trackingEventStatus } = require('../lib/order-tracking');

test('carrier milestones retain buyer-facing classification in persisted order timelines', () => {
  const types = [
    'in_transit', 'arrived_at_facility', 'departed_facility', 'out_for_delivery',
    'delivery_attempted', 'available_for_pickup', 'pickup_complete', 'exception',
    'delayed', 'customs_clearance', 'customs_hold', 'return_to_sender', 'delivered'
  ];
  const events = types.map((event_type, index) => ({
    id: String(index + 1), order_id: 'order-1', event_type,
    created_at: new Date(Date.UTC(2026, 11, 1, index)).toISOString()
  }));
  const timeline = buildOrderTimeline({ id: 'order-1' }, events);
  assert.deepEqual(timeline.map(row => row.type), types);
  assert.equal(timeline.find(row => row.type === 'out_for_delivery').category, 'out_for_delivery');
  assert.equal(timeline.find(row => row.type === 'delivery_attempted').attentionRequired, true);
  assert.equal(timeline.find(row => row.type === 'customs_hold').attentionRequired, true);
  assert.equal(timeline.find(row => row.type === 'return_to_sender').terminal, true);
  assert.equal(timeline.find(row => row.type === 'delivered').category, 'delivered');
});

test('carrier milestone classification stays neutral for unknown event types', () => {
  assert.deepEqual(trackingEventStatus('future_carrier_code'), {
    category: 'update', attentionRequired: false, terminal: false
  });
});

test('timeline remains isolated to the requested order', () => {
  const timeline = buildOrderTimeline({ id: 'order-1' }, [
    { id: '1', order_id: 'order-1', event_type: 'in_transit', created_at: '2026-12-01T00:00:00Z' },
    { id: '2', order_id: 'order-2', event_type: 'delivered', created_at: '2026-12-01T01:00:00Z' }
  ]);
  assert.deepEqual(timeline.map(row => row.id), ['1']);
});
