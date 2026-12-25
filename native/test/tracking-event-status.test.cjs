'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { trackingEventStatus, buildOrderTimeline, orderEventLabel } = require('../lib/order-tracking');

test('flags delivery failures and carrier exceptions as buyer-actionable', () => {
  for (const type of ['delivery_attempted','exception','delayed','customs_hold']) {
    assert.deepEqual(trackingEventStatus(type), { category:'attention', attentionRequired:true, terminal:false });
    assert.match(orderEventLabel(type), /^Action needed/);
  }
});
test('marks return to sender as attention and terminal', () => {
  assert.deepEqual(trackingEventStatus('return_to_sender'), { category:'attention', attentionRequired:true, terminal:true });
});
test('distinguishes progress, pickup, out-for-delivery and delivered states', () => {
  assert.equal(trackingEventStatus('in_transit').category,'in_transit');
  assert.equal(trackingEventStatus('available_for_pickup').category,'pickup');
  assert.equal(trackingEventStatus('out_for_delivery').category,'out_for_delivery');
  assert.equal(trackingEventStatus('delivered').terminal,true);
});
test('adds structured attention metadata to the existing buyer timeline rows', () => {
  const rows=buildOrderTimeline({id:'o1'},[
    {id:'1',order_id:'o1',event_type:'delivery_attempted',created_at:'2026-12-24T10:00:00Z'},
    {id:'2',order_id:'o1',event_type:'in_transit',created_at:'2026-12-24T11:00:00Z'}
  ]);
  assert.equal(rows[0].attentionRequired,true);
  assert.equal(rows[0].category,'attention');
  assert.equal(rows[1].attentionRequired,false);
  assert.equal(rows[1].category,'in_transit');
});
test('unknown carrier event types remain neutral and never trigger false alarms', () => {
  assert.deepEqual(trackingEventStatus('new_vendor_code'), {category:'update',attentionRequired:false,terminal:false});
});
