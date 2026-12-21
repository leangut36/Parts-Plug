'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { summarizeSellerDispatchQueue } = require('../lib/seller-dispatch-queue');
const rows = [
 {id:'new',seller_id:'seller-a',status:'paid',test_mode:true,created_at:'2026-12-17T05:00:00Z'},
 {id:'old',seller_id:'seller-a',status:'paid',test_mode:true,created_at:'2026-12-17T01:00:00Z'},
 {id:'shipped',seller_id:'seller-a',status:'shipped',test_mode:true,created_at:'2026-12-17T00:00:00Z'},
 {id:'other',seller_id:'seller-b',status:'paid',test_mode:true,created_at:'2026-12-17T00:00:00Z'},
 {id:'live',seller_id:'seller-a',status:'paid',test_mode:false,created_at:'2026-12-17T00:00:00Z'}
];
const now=Date.parse('2026-12-17T06:00:00Z');
test('counts only this seller test orders awaiting dispatch',()=>assert.equal(summarizeSellerDispatchQueue(rows,'seller-a',now).count,2));
test('prioritizes oldest paid order and calculates its age',()=>{const r=summarizeSellerDispatchQueue(rows,'seller-a',now);assert.equal(r.oldestOrderId,'old');assert.equal(r.oldestAgeHours,5);assert.deepEqual(r.orderIds,['old','new']);});
test('dispatch attention follows seller handling-time SLA',()=>{const q=[{id:'sla',seller_id:'seller-a',status:'paid',test_mode:true,created_at:'2026-12-14T06:00:00Z'}];assert.equal(summarizeSellerDispatchQueue(q,'seller-a',Date.parse('2026-12-17T07:00:00Z'),4).attentionCount,0);const r=summarizeSellerDispatchQueue(q,'seller-a',Date.parse('2026-12-17T07:00:00Z'),3);assert.equal(r.attentionCount,1);assert.equal(r.oldestDueAt,'2026-12-17T06:00:00.000Z');assert.equal(r.oldestOverdueHours,1);});
test('excludes future-created orders and safely defaults invalid handling preferences',()=>{const q=[{id:'future',seller_id:'seller-a',status:'paid',test_mode:true,created_at:'2026-12-18T06:00:00Z'}];assert.equal(summarizeSellerDispatchQueue(q,'seller-a',now).count,0);assert.equal(summarizeSellerDispatchQueue(rows,'seller-a',now,99).attentionCount,0);});
test('returns safe summary for invalid or unmatched input',()=>{assert.deepEqual(summarizeSellerDispatchQueue(rows,'',0),{count:0,oldestOrderId:null,oldestAgeHours:null,orderIds:[],attentionCount:0,oldestDueAt:null,oldestOverdueHours:null,overdueOrderIds:[],dueSoonOrderIds:[],onTrackCount:0});assert.equal(summarizeSellerDispatchQueue([],'seller-a').count,0);});
test('ignores malformed dates and rows without identities',()=>assert.equal(summarizeSellerDispatchQueue([{seller_id:'seller-a',status:'paid',test_mode:true,created_at:'bad'}],'seller-a').count,0));
test('prioritizes overdue, due within 24 hours, then on-track orders',()=>{const base=Date.parse('2026-12-19T12:00:00Z');const q=[{id:'safe',seller_id:'seller-a',status:'paid',test_mode:true,created_at:'2026-12-19T11:00:00Z'},{id:'soon',seller_id:'seller-a',status:'paid',test_mode:true,created_at:'2026-12-16T18:00:00Z'},{id:'late',seller_id:'seller-a',status:'paid',test_mode:true,created_at:'2026-12-15T11:00:00Z'}];const r=summarizeSellerDispatchQueue(q,'seller-a',base,3);assert.deepEqual(r.overdueOrderIds,['late']);assert.deepEqual(r.dueSoonOrderIds,['soon']);assert.deepEqual(r.orderIds,['late','soon','safe']);assert.equal(r.onTrackCount,1);});

test('deduplicates repeated order rows and keeps the earliest valid creation time',()=>{const q=[{id:'same',seller_id:'seller-a',status:'paid',test_mode:true,created_at:'2026-12-17T05:00:00Z'},{id:'same',seller_id:'seller-a',status:'paid',test_mode:true,created_at:'2026-12-17T04:00:00Z'},{id:'same',seller_id:'seller-a',status:'paid',test_mode:true,created_at:'2026-12-17T05:30:00Z'}];const r=summarizeSellerDispatchQueue(q,'seller-a',Date.parse('2026-12-17T06:00:00Z'));assert.equal(r.count,1);assert.deepEqual(r.orderIds,['same']);assert.equal(r.oldestAgeHours,2);});
