'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { orderNotificationTarget, orderEventRequest } = require('../lib/order-notification');
const buyer='11111111-1111-4111-8111-111111111111';
const seller='22222222-2222-4222-8222-222222222222';
const order='33333333-3333-4333-8333-333333333333';
const event='44444444-4444-4444-8444-444444444444';
test('buyer delivery event targets only the seller', () => {
 const row={id:event,order_id:order,actor_id:buyer,event_type:'status_changed'};
 const target=orderNotificationTarget(row,{id:order,buyer_id:buyer,seller_id:seller,test_mode:true},buyer);
 assert.deepEqual(target,{recipientId:seller,orderId:order,eventType:'status_changed'});
 assert.deepEqual(orderEventRequest(event),{ok:true,value:{eventId:event}});
});
test('delivery event cannot notify for production or another order', () => {
 const row={id:event,order_id:order,actor_id:buyer,event_type:'status_changed'};
 assert.equal(orderNotificationTarget(row,{id:order,buyer_id:buyer,seller_id:seller,test_mode:false},buyer),null);
 assert.equal(orderNotificationTarget(row,{id:'55555555-5555-4555-8555-555555555555',buyer_id:buyer,seller_id:seller,test_mode:true},buyer),null);
});
