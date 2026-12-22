'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeShipmentTimeline } = require('../lib/shipment-timeline');

test('orders valid tracking events chronologically', () => {
  const result = normalizeShipmentTimeline([
    {id:'b',status:'delivered',occurred_at:'2026-12-20T12:00:00Z'},
    {id:'a',status:'shipped',occurred_at:'2026-12-19T12:00:00Z'}
  ]);
  assert.deepEqual(result.map(x => x.id), ['a','b']);
});

test('drops malformed events and unknown carrier statuses', () => {
  const result = normalizeShipmentTimeline([
    {id:'x',status:'mystery',occurred_at:'2026-12-20T12:00:00Z'},
    {id:'y',status:'in_transit',occurred_at:'not-a-date'},
    null
  ]);
  assert.deepEqual(result, []);
});

test('deduplicates repeated event IDs using the newest timestamp', () => {
  const result = normalizeShipmentTimeline([
    {id:'scan-1',status:'shipped',occurred_at:'2026-12-19T12:00:00Z'},
    {id:'scan-1',status:'in_transit',occurred_at:'2026-12-20T12:00:00Z'}
  ]);
  assert.equal(result.length, 1);
  assert.equal(result[0].status, 'in_transit');
});

test('bounds untrusted carrier descriptions and locations', () => {
  const result = normalizeShipmentTimeline([{
    id:'scan-2',status:'exception',occurred_at:'2026-12-20T12:00:00Z',
    description:'d'.repeat(300),location:'l'.repeat(150)
  }]);
  assert.equal(result[0].description.length, 240);
  assert.equal(result[0].location.length, 120);
});

test('returns an empty timeline for non-array input', () => {
  assert.deepEqual(normalizeShipmentTimeline(null), []);
});

test('summarizes the latest carrier scan for the buyer order screen', () => {
  const { getShipmentTrackingSummary } = require('../lib/shipment-timeline');
  const summary = getShipmentTrackingSummary([
    {id:'a',status:'shipped',occurred_at:'2026-12-19T12:00:00Z',location:'Origin'},
    {id:'b',status:'out_for_delivery',occurred_at:'2026-12-20T12:00:00Z',location:'Fairfax'}
  ]);
  assert.equal(summary.currentStatus, 'out_for_delivery');
  assert.equal(summary.currentStatusLabel, 'Out for delivery');
  assert.equal(summary.latestLocation, 'Fairfax');
  assert.equal(summary.delivered, false);
});

test('only an explicit latest delivered scan marks tracking complete', () => {
  const { getShipmentTrackingSummary } = require('../lib/shipment-timeline');
  const summary = getShipmentTrackingSummary([
    {id:'a',status:'delivered',occurred_at:'2026-12-20T12:00:00Z'},
    {id:'b',status:'exception',occurred_at:'2026-12-21T12:00:00Z'}
  ]);
  assert.equal(summary.delivered, false);
  assert.equal(summary.currentStatus, 'exception');
  assert.equal(summary.hasException, true);
});

test('sanitizes carrier control characters and limits the returned timeline', () => {
  const { getShipmentTrackingSummary } = require('../lib/shipment-timeline');
  const summary = getShipmentTrackingSummary(Array.from({length:5}, (_, i) => ({
    id:String(i),status:'in_transit',occurred_at:new Date(Date.UTC(2026,0,1,i)).toISOString(),
    description:'Hub\\nscan\\u0000 update',location:'Fairfax\\nVA'
  })), {limit:2});
  assert.equal(summary.timeline.length, 2);
  assert.equal(summary.timeline[0].id, '3');
  assert.equal(summary.timeline[0].description, 'Hub scan update');
  assert.equal(summary.timeline[0].location, 'Fairfax VA');
});
