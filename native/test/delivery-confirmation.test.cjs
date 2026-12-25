'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { deliveryConfirmationRequest } = require('../lib/delivery-confirmation');
const now = Date.parse('2026-12-21T12:00:00Z');
const order = { id:'order-1', buyerId:'buyer-1', role:'buyer', status:'shipped', testMode:true };
const shipment = [{ id:'event-1', order_id:'order-1', event_type:'tracking_added', created_at:'2026-12-20T12:00:00Z' }];
const event = (id, event_type, actor_id, created_at='2026-12-21T11:00:00Z', to_status=null) => ({id,order_id:'order-1',event_type,actor_id,created_at,to_status});

test('buyer can confirm delivery when a persisted shipment event exists', () => assert.deepEqual(deliveryConfirmationRequest(order, shipment, now), {ok:true,value:{p_order:'order-1'}}));
test('seller cannot confirm delivery', () => assert.equal(deliveryConfirmationRequest({...order,role:'seller'}, shipment, now).ok,false));
test('production orders cannot use test delivery confirmation', () => assert.equal(deliveryConfirmationRequest({...order,testMode:false}, shipment, now).ok,false));
test('unshipped orders cannot be confirmed', () => assert.equal(deliveryConfirmationRequest({...order,status:'paid'}, shipment, now).ok,false));
test('missing order identity is rejected', () => assert.equal(deliveryConfirmationRequest({...order,id:' '}, shipment, now).ok,false));
test('a status without an order-scoped shipment event is insufficient', () => assert.equal(deliveryConfirmationRequest(order, [], now).ok,false));
test('events belonging to another order cannot authorize confirmation', () => assert.equal(deliveryConfirmationRequest(order, [{...shipment[0],order_id:'other'}], now).ok,false));
test('future-dated shipment events cannot authorize confirmation', () => assert.equal(deliveryConfirmationRequest(order, [{...shipment[0],created_at:'2026-12-22T12:00:00Z'}], now).ok,false));
test('malformed shipment timestamps cannot authorize confirmation', () => assert.equal(deliveryConfirmationRequest(order, [{...shipment[0],created_at:'not-a-date'}], now).ok,false));
test('non-array event input fails closed', () => assert.equal(deliveryConfirmationRequest(order, null, now).ok,false));
test('a seller delivery scan does not prevent buyer receipt confirmation', () => assert.equal(deliveryConfirmationRequest(order, [...shipment,event('delivered-1','delivered','seller-1')], now).ok,true));
test('a prior buyer receipt confirmation prevents duplicate confirmation', () => assert.equal(deliveryConfirmationRequest(order, [...shipment,event('confirmed-1','delivery_confirmed','buyer-1')], now).ok,false));
test('a buyer status-transition receipt event prevents duplicate confirmation', () => assert.equal(deliveryConfirmationRequest(order, [...shipment,event('confirmed-2','status_changed','buyer-1','2026-12-21T11:00:00Z','delivered')], now).ok,false));
test('a future buyer receipt event does not prevent a current confirmation', () => assert.equal(deliveryConfirmationRequest(order, [...shipment,event('future','delivery_confirmed','buyer-1','2026-12-22T12:00:00Z')], now).ok,true));
test('delivery event from another order does not prevent confirmation', () => assert.equal(deliveryConfirmationRequest(order, [...shipment,{...event('other','delivered','seller-1'),order_id:'other-order'}], now).ok,true));

test('delivered order status cannot be confirmed again', () => assert.equal(deliveryConfirmationRequest({...order,status:'delivered'}, shipment, now).ok,false));
test('role and status matching is case-insensitive after normalization', () => assert.equal(deliveryConfirmationRequest({...order,role:' BUYER ',status:' SHIPPED '}, shipment, now).ok,true));
