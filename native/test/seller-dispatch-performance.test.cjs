'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { summarizeSellerDispatchPerformance } = require('../lib/seller-dispatch-performance');
const orders = [
 {id:'a',seller_id:'s1',status:'shipped',test_mode:true,created_at:'2026-12-01T00:00:00Z'},
 {id:'b',seller_id:'s1',status:'shipped',test_mode:true,created_at:'2026-12-01T00:00:00Z'},
 {id:'c',seller_id:'s2',status:'shipped',test_mode:true,created_at:'2026-12-01T00:00:00Z'},
 {id:'live',seller_id:'s1',status:'shipped',test_mode:false,created_at:'2026-12-01T00:00:00Z'},
 {id:'cancel',seller_id:'s1',status:'cancelled',test_mode:true,created_at:'2026-12-01T00:00:00Z'}
];
const events = [
 {order_id:'a',event_type:'tracking_added',created_at:'2026-12-02T00:00:00Z'},
 {order_id:'b',event_type:'shipped',created_at:'2026-12-05T00:00:00Z'},
 {order_id:'c',event_type:'shipped',created_at:'2026-12-01T01:00:00Z'},
 {order_id:'live',event_type:'shipped',created_at:'2026-12-01T01:00:00Z'},
 {order_id:'cancel',event_type:'shipped',created_at:'2026-12-01T01:00:00Z'}
];
const now=Date.parse('2026-12-06T00:00:00Z');
test('reports on-time and late dispatch rate using only this seller test orders',()=>{ const r=summarizeSellerDispatchPerformance(orders,events,'s1',now,3); assert.deepEqual(r,{sampleSize:2,onTimeCount:1,lateCount:1,onTimeRate:50,averageDispatchHours:60}); });
test('ignores events from other orders and future events',()=>{ const r=summarizeSellerDispatchPerformance([{id:'a',seller_id:'s1',status:'shipped',test_mode:true,created_at:'2026-12-01T00:00:00Z'}],[{order_id:'a',event_type:'shipped',created_at:'2026-12-07T00:00:00Z'},{order_id:'other',event_type:'shipped',created_at:'2026-12-02T00:00:00Z'}],'s1',now); assert.equal(r.sampleSize,0); assert.equal(r.onTimeRate,null); });
test('uses earliest valid dispatch and earliest duplicate order creation',()=>{ const r=summarizeSellerDispatchPerformance([{id:'a',seller_id:'s1',status:'shipped',test_mode:true,created_at:'2026-12-01T01:00:00Z'},{id:'a',seller_id:'s1',status:'shipped',test_mode:true,created_at:'2026-12-01T00:00:00Z'}],[{order_id:'a',event_type:'shipped',created_at:'2026-12-02T00:00:00Z'},{order_id:'a',event_type:'tracking_added',created_at:'2026-12-03T00:00:00Z'}],'s1',now,3); assert.equal(r.sampleSize,1); assert.equal(r.averageDispatchHours,24); });
test('excludes cancelled, refunded, live and malformed orders',()=>{ const rows=['cancelled','refunded'].map((status,i)=>({id:String(i),seller_id:'s1',status,test_mode:true,created_at:'2026-12-01T00:00:00Z'})); rows.push({id:'live',seller_id:'s1',status:'shipped',test_mode:false,created_at:'2026-12-01T00:00:00Z'},{id:'bad',seller_id:'s1',status:'shipped',test_mode:true,created_at:'bad'}); assert.equal(summarizeSellerDispatchPerformance(rows,[{order_id:'0',event_type:'shipped',created_at:'2026-12-02T00:00:00Z'}],'s1',now).sampleSize,0); });
test('handles invalid inputs and SLA bounds safely',()=>{ assert.equal(summarizeSellerDispatchPerformance(null,events,'s1').sampleSize,0); const r=summarizeSellerDispatchPerformance(orders,events,'s1',now,99); assert.equal(r.onTimeCount,1); });
