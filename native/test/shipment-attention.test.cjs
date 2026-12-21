'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { shipmentAttention, FOLLOW_UP_AFTER_HOURS } = require('../lib/shipment-attention');
const now = Date.parse('2026-12-17T12:00:00Z');
test('paid orders are identified as awaiting seller dispatch', () => assert.deepEqual(shipmentAttention({id:'o1',status:'paid'}, [], now), {state:'awaiting_dispatch',ageHours:null}));
test('recent tracking is distinguished from overdue follow-up', () => {
 const events=[{order_id:'o1',event_type:'tracking_added',created_at:'2026-12-16T12:00:00Z'}];
 assert.deepEqual(shipmentAttention({id:'o1',status:'shipped'},events,now),{state:'tracking_recorded',ageHours:24});
 events[0].created_at=new Date(now-FOLLOW_UP_AFTER_HOURS*3600000).toISOString();
 assert.deepEqual(shipmentAttention({id:'o1',status:'shipped'},events,now),{state:'follow_up',ageHours:72});
});
test('ignores unrelated, malformed and future events', () => {
 const events=[{order_id:'other',event_type:'tracking_added',created_at:'2026-12-16T00:00:00Z'},{order_id:'o1',event_type:'tracking_added',created_at:'invalid'},{order_id:'o1',event_type:'tracking_added',created_at:'2026-12-18T00:00:00Z'}];
 assert.deepEqual(shipmentAttention({id:'o1',status:'shipped'},events,now),{state:'tracking_unavailable',ageHours:null});
});
test('terminal orders never request follow-up', () => {
 for(const status of ['delivered','cancelled','refunded']) assert.deepEqual(shipmentAttention({id:'o1',status},[{order_id:'o1',event_type:'tracking_added',created_at:'2026-12-01T00:00:00Z'}],now),{state:'complete',ageHours:null});
});
test('recorded shipment activity takes precedence over a lagging paid order status', () => assert.deepEqual(shipmentAttention({id:'o1',status:'paid'},[{order_id:'o1',event_type:'tracking_added',created_at:'2026-12-16T12:00:00Z'}],now),{state:'tracking_recorded',ageHours:24}));
test('stale shipment activity on a paid order still requests carrier follow-up', () => assert.deepEqual(shipmentAttention({id:'o1',status:'paid'},[{order_id:'o1',event_type:'shipped',created_at:'2026-12-13T12:00:00Z'}],now),{state:'follow_up',ageHours:96}));
test('paid orders without shipment activity remain in the dispatch queue', () => assert.deepEqual(shipmentAttention({id:'o1',status:'paid'},[],now),{state:'awaiting_dispatch',ageHours:null}));
test('a recent tracking correction resets the carrier follow-up clock', () => {
 const events=[{order_id:'o1',event_type:'tracking_added',created_at:'2026-12-13T12:00:00Z'},{order_id:'o1',event_type:'tracking_updated',created_at:'2026-12-17T10:00:00Z'}];
 assert.deepEqual(shipmentAttention({id:'o1',status:'shipped'},events,now),{state:'tracking_recorded',ageHours:2});
});
test('an overdue tracking correction is eligible for follow-up', () => assert.deepEqual(shipmentAttention({id:'o1',status:'shipped'},[{order_id:'o1',event_type:'tracking_updated',created_at:'2026-12-13T12:00:00Z'}],now),{state:'follow_up',ageHours:96}));
test('invalid clock input fails closed', () => assert.deepEqual(shipmentAttention({id:'o1',status:'paid'},[],NaN),{state:'unavailable',ageHours:null}));


test('delivery event completes shipment attention before order status catches up', () => {
  const events = [{ order_id: 'o1', event_type: 'delivered', created_at: '2026-12-17T11:00:00Z' }];
  assert.deepEqual(shipmentAttention({ id: 'o1', status: 'shipped' }, events, now), { state: 'complete', ageHours: null });
});

test('future delivery event does not complete shipment attention early', () => {
  const events = [{ order_id: 'o1', event_type: 'delivery_confirmed', created_at: '2026-12-18T11:00:00Z' }];
  assert.deepEqual(shipmentAttention({ id: 'o1', status: 'shipped' }, events, now), { state: 'tracking_unavailable', ageHours: null });
});
