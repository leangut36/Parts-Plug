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
