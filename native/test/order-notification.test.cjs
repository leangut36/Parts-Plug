'use strict';
const test=require('node:test'); const assert=require('node:assert/strict');
const {orderEventRequest,orderNotificationTarget}=require('../lib/order-notification');
const buyer='11111111-1111-4111-8111-111111111111', seller='22222222-2222-4222-8222-222222222222', orderId='33333333-3333-4333-8333-333333333333', eventId='44444444-4444-4444-8444-444444444444';
test('accepts only a canonical event UUID',()=>{assert.deepEqual(orderEventRequest(eventId),{ok:true,value:{eventId}});assert.equal(orderEventRequest('bad').ok,false);});
test('notifies the other order participant for an authenticated test event',()=>{const target=orderNotificationTarget({id:eventId,order_id:orderId,actor_id:seller,event_type:'shipped'},{id:orderId,buyer_id:buyer,seller_id:seller,test_mode:true},seller);assert.equal(target.recipientId,buyer);});
test('rejects events not authored by the caller',()=>{assert.equal(orderNotificationTarget({id:eventId,order_id:orderId,actor_id:buyer},{id:orderId,buyer_id:buyer,seller_id:seller,test_mode:true},seller),null);});
test('rejects production orders until live commerce is approved',()=>{assert.equal(orderNotificationTarget({id:eventId,order_id:orderId,actor_id:seller},{id:orderId,buyer_id:buyer,seller_id:seller,test_mode:false},seller),null);});
test('rejects unrelated orders and nonparticipants',()=>{assert.equal(orderNotificationTarget({id:eventId,order_id:orderId,actor_id:seller},{id:'55555555-5555-4555-8555-555555555555',buyer_id:buyer,seller_id:seller,test_mode:true},seller),null);assert.equal(orderNotificationTarget({id:eventId,order_id:orderId,actor_id:seller},{id:orderId,buyer_id:buyer,seller_id:seller,test_mode:true},'66666666-6666-4666-8666-666666666666'),null);});
