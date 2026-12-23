'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { shipmentActionGuidance } = require('../lib/shipment-action-guidance');

const order = (role='buyer', status='paid') => ({ id:'order-1', role, status });
const attention = state => ({ state });
test('seller receives an add-tracking action while awaiting dispatch', () => {
  assert.equal(shipmentActionGuidance(order('seller'), attention('awaiting_dispatch')).state, 'add_tracking');
});
test('buyer is told to wait for dispatch without implying carrier movement', () => {
  const result = shipmentActionGuidance(order(), attention('awaiting_dispatch'));
  assert.equal(result.state, 'contact_seller');
  assert.match(result.detail, /handling window/);
});
test('stale tracking directs both parties to check the carrier', () => {
  assert.equal(shipmentActionGuidance(order('seller','shipped'), attention('follow_up')).state, 'check_carrier');
});
test('tracking conflicts take precedence over routine monitoring', () => {
  const result = shipmentActionGuidance(order('buyer','shipped'), attention('tracking_recorded'), { issues:[{severity:'warning'}] });
  assert.equal(result.state, 'review_tracking');
});
test('terminal orders do not request more shipment work', () => {
  assert.equal(shipmentActionGuidance(order('buyer','delivered'), attention('complete')).state, 'complete');
});
test('unknown roles and missing attention fail closed', () => {
  assert.equal(shipmentActionGuidance({id:'x',role:'admin'}, attention('awaiting_dispatch')).state, 'unavailable');
  assert.equal(shipmentActionGuidance(order(), null).state, 'unavailable');
});
