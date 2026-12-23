const test = require('node:test');
const assert = require('node:assert/strict');
const { sellerDispatchDashboard } = require('../lib/seller-dispatch-dashboard');
const now = Date.parse('2026-12-23T12:00:00Z');
const order = (id, ageHours, status = 'paid', seller = 'seller-a', testMode = true) => ({ id, seller_id: seller, status, test_mode: testMode, created_at: new Date(now - ageHours * 3600000).toISOString() });
test('prioritizes overdue paid orders ahead of due-soon and on-track orders', () => {
 const r=sellerDispatchDashboard([order('late',80),order('soon',71),order('ok',24)],[],'seller-a',now,3);
 assert.deepEqual(r.overdueOrderIds,['late']); assert.deepEqual(r.dueSoonOrderIds,['soon']); assert.equal(r.onTrackCount,1); assert.equal(r.orderIds[0],'late');
});
test('excludes other sellers, non-test orders, shipped and terminal orders', () => {
 const r=sellerDispatchDashboard([order('other',100,'paid','seller-b'),order('live',100,'paid','seller-a',false),order('shipped',100,'shipped'),order('cancelled',100,'cancelled')],[],'seller-a',now,3); assert.equal(r.count,0);
});
test('deduplicates repeated order rows and uses earliest creation timestamp', () => {
 const r=sellerDispatchDashboard([order('duplicate',20),order('duplicate',90)],[],'seller-a',now,3); assert.equal(r.count,1); assert.equal(r.oldestAgeHours,90);
});
test('calculates on-time performance from first valid tracking event', () => {
 const orders=[order('a',48),order('b',100)]; const events=[{order_id:'a',event_type:'tracking_added',created_at:new Date(now-24*3600000).toISOString()},{order_id:'b',event_type:'tracking_added',created_at:new Date(now-20*3600000).toISOString()}];
 const r=sellerDispatchDashboard(orders,events,'seller-a',now,3); assert.equal(r.performance.sampleSize,2); assert.equal(r.performance.onTimeRate,50); assert.equal(r.performance.averageDispatchHours,52);
});
test('ignores malformed and future event timestamps', () => {
 const r=sellerDispatchDashboard([order('bad',0)],[{order_id:'bad',event_type:'tracking_added',created_at:'not-a-date'},{order_id:'bad',event_type:'tracking_added',created_at:new Date(now+1000).toISOString()}],'seller-a',now,3); assert.equal(r.performance.sampleSize,0);
});
test('handles empty and invalid inputs without throwing', () => {
 assert.equal(sellerDispatchDashboard([],[],'seller-a',now).headline,'No paid test orders awaiting dispatch'); assert.equal(sellerDispatchDashboard(null,null,'',now).count,0);
});
