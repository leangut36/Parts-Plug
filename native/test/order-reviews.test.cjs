'use strict';
const test=require('node:test');const assert=require('node:assert/strict');
const {validateOrderReview,normalizeOrderReview}=require('../lib/order-reviews');
const order={id:'o1',buyer_id:'b1',status:'delivered',test_mode:true};
test('buyer can review delivered test order',()=>{const r=validateOrderReview(order,5,'Arrived safely and matched the listing.','b1');assert.equal(r.ok,true);assert.equal(r.value.rating,5);});
test('blocks seller and unrelated reviewers',()=>{assert.equal(validateOrderReview(order,5,'A useful review text','s1').ok,false);assert.equal(validateOrderReview(order,5,'A useful review text','x').ok,false);});
test('blocks non-test and undelivered orders',()=>{assert.equal(validateOrderReview({...order,test_mode:false},5,'A useful review text','b1').ok,false);assert.equal(validateOrderReview({...order,status:'shipped'},5,'A useful review text','b1').ok,false);});
test('enforces rating and text boundaries',()=>{assert.equal(validateOrderReview(order,0,'A useful review text','b1').ok,false);assert.equal(validateOrderReview(order,6,'A useful review text','b1').ok,false);assert.equal(validateOrderReview(order,4,'tiny','b1').ok,false);assert.equal(validateOrderReview(order,4,'x'.repeat(1001),'b1').ok,false);});
test('normalizes only valid persisted ratings',()=>{assert.equal(normalizeOrderReview({order_id:'o1',rating:4,body:'Good'}).rating,4);assert.equal(normalizeOrderReview({order_id:'o1',rating:8}),null);});
