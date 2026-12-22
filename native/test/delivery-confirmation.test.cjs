'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { deliveryConfirmationRequest } = require('../lib/delivery-confirmation');
const now = Date.parse('2026-12-21T12:00:00Z');
const order = { id:'order-1', role:'buyer', status:'shipped', testMode:true };
const shipment = [{ id:'event-1', order_id:'order-1', event_type:'tracking_added', created_at:'2026-12-20T12:00:00Z' }];

test('buyer can confirm delivery when a persisted shipment event exists', () => assert.deepEqual(deliveryConfirmationRequest(order, shipment, now), {ok:true,value:{p_order:'order-1'}}));
test('seller cannot confirm delivery', () => assert.equal(deliveryConfirmationRequest({...order,role:'seller'}, shipment, now).ok,false));
test('production orders cannot use test delivery confirmation', () => assert.equal(deliveryConfirmationRequest({...order,testMode:false}, shipment, now).ok,false));
test('unshipped orders cannot be confirmed', () => assert.equal(deliveryConfirmationRequest({...order,status:'paid'}, shipment, now).ok,false));
test('delivered orders cannot be confirmed twice', () => assert.equal(deliveryConfirmationRequest({...order,status:'delivered'}, shipment, now).ok,false));
test('missing order identity is rejected', () => assert.equal(deliveryConfirmationRequest({...order,id:' '}, shipment, now).ok,false));
test('a status without an order-scoped shipment event is insufficient', () => assert.equal(deliveryConfirmationRequest(order, [], now).ok,false));
test('events belonging to another order cannot authorize confirmation', () => assert.equal(deliveryConfirmationRequest(order, [{...shipment[0],order_id:'other'}], now).ok,false));
test('future-dated shipment events cannot authorize confirmation', () => assert.equal(deliveryConfirmationRequest(order, [{...shipment[0],created_at:'2026-12-22T12:00:00Z'}], now).ok,false));
test('malformed shipment timestamps cannot authorize confirmation', () => assert.equal(deliveryConfirmationRequest(order, [{...shipment[0],created_at:'not-a-date'}], now).ok,false));
test('non-array event input fails closed', () => assert.equal(deliveryConfirmationRequest(order, null, now).ok,false));

test('delivery cannot be confirmed twice when a delivered event is already persisted', () => {
  const events = [...shipment, { id:'delivered-1', order_id:'order-1', event_type:'delivered', created_at:'2026-12-21T11:00:00Z' }];
  assert.equal(deliveryConfirmationRequest(order, events, now).ok, false);
});

test('delivery confirmation is blocked by a delivery_confirmed event', () => {
  const events = [...shipment, { id:'confirmed-1', order_id:'order-1', event_type:'delivery_confirmed', created_at:'2026-12-21T11:00:00Z' }];
  assert.equal(deliveryConfirmationRequest(order, events, now).ok, false);
});

test('future delivery events do not block a valid current buyer confirmation', () => {
  const events = [...shipment, { id:'future-delivered', order_id:'order-1', event_type:'delivered', created_at:'2026-12-22T11:00:00Z' }];
  assert.equal(deliveryConfirmationRequest(order, events, now).ok, true);
});

test('delivery events from another order do not block confirmation', () => {
  const events = [...shipment, { id:'other-delivered', order_id:'other-order', event_type:'delivered', created_at:'2026-12-21T11:00:00Z' }];
  assert.equal(deliveryConfirmationRequest(order, events, now).ok, true);
});

test('role and status matching is case-insensitive after normalization', () => {
  assert.equal(deliveryConfirmationRequest({...order, role:' BUYER ', status:' SHIPPED '}, shipment, now).ok, true);
});
