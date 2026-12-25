'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { summarizeSellerDispatchQueue } = require('../lib/seller-dispatch-queue');
const { summarizeSellerDispatchPerformance } = require('../lib/seller-dispatch-performance');
const seller = 'seller-a';
const now = Date.parse('2026-12-25T12:00:00Z');
const order = (id, ageHours, promised_handling_days, status='paid') => ({
  id, seller_id:seller, test_mode:true, status, promised_handling_days,
  created_at:new Date(now-ageHours*3600000).toISOString()
});
test('queue honors each order snapshot instead of changed seller defaults', () => {
  const result = summarizeSellerDispatchQueue([
    order('short', 50, 1), order('long', 50, 5), order('fallback', 50, null)
  ], seller, now, 3);
  const byId = Object.fromEntries(result.items.map(item => [item.id, item]));
  assert.equal(byId.short.state, 'overdue');
  assert.equal(byId.short.handlingDays, 1);
  assert.equal(byId.long.state, 'on_track');
  assert.equal(byId.long.handlingDays, 5);
  assert.equal(byId.fallback.state, 'on_track');
  assert.equal(byId.fallback.handlingDays, 3);
});
test('performance scores completed dispatch against each order snapshot', () => {
  const orders = [order('short', 48, 1, 'shipped'), order('long', 48, 5, 'shipped')];
  const events = [
    {order_id:'short',event_type:'shipped',created_at:new Date(now-24*3600000).toISOString()},
    {order_id:'long',event_type:'shipped',created_at:new Date(now-24*3600000).toISOString()}
  ];
  const result = summarizeSellerDispatchPerformance(orders, events, seller, now, 3);
  assert.equal(result.sampleSize, 2);
  assert.equal(result.onTimeCount, 1);
  assert.equal(result.lateCount, 1);
  assert.equal(result.onTimeRate, 50);
});
test('pending overdue classification uses saved handling days', () => {
  const result = summarizeSellerDispatchPerformance([order('one-day', 30, 1), order('five-day', 30, 5)], [], seller, now, 3);
  assert.equal(result.pendingCount, 2);
  assert.equal(result.overduePendingCount, 1);
  assert.deepEqual(result.pendingOrderIds, ['one-day','five-day']);
});
test('invalid snapshot safely falls back to current seller preference', () => {
  const result = summarizeSellerDispatchQueue([order('bad', 80, 99)], seller, now, 2);
  assert.equal(result.items[0].handlingDays, 2);
  assert.equal(result.items[0].state, 'overdue');
});
