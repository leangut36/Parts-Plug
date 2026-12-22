'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { inspectShipmentIntegrity } = require('../lib/shipment-integrity');
const at = (id, type, date, extra = {}) => ({ id, order_id: 'o1', event_type: type, created_at: date, ...extra });

test('returns null for invalid orders or clocks', () => {
  assert.equal(inspectShipmentIntegrity(null, []), null);
  assert.equal(inspectShipmentIntegrity({ id: 'o1' }, [], NaN), null);
});
test('warns when a shipped order has neither event nor order tracking', () => {
  const result = inspectShipmentIntegrity({ id: 'o1', status: 'shipped' }, [], Date.parse('2026-12-20T00:00:00Z'));
  assert.equal(result.ok, false);
  assert.equal(result.issues[0].code, 'shipped_without_tracking');
});
test('does not warn when tracking is present on the order', () => {
  const result = inspectShipmentIntegrity({ id: 'o1', status: 'shipped', tracking_number: '12345678' }, [], Date.parse('2026-12-20T00:00:00Z'));
  assert.equal(result.ok, true);
});
test('detects future-dated tracking but ignores unrelated orders', () => {
  const result = inspectShipmentIntegrity({ id: 'o1', status: 'shipped' }, [at('future', 'tracking_added', '2026-12-21T00:00:00Z'), { ...at('other', 'tracking_added', '2026-12-21T00:00:00Z'), order_id: 'o2' }], Date.parse('2026-12-20T00:00:00Z'));
  assert.equal(result.futureTrackingCount, 1);
  assert.ok(result.issues.some(issue => issue.code === 'future_tracking_event'));
});
test('detects tracking corrections recorded after delivery', () => {
  const result = inspectShipmentIntegrity({ id: 'o1', status: 'delivered' }, [at('ship', 'tracking_added', '2026-12-18T00:00:00Z'), at('delivered', 'delivery_confirmed', '2026-12-19T00:00:00Z'), at('correction', 'tracking_updated', '2026-12-20T00:00:00Z')], Date.parse('2026-12-21T00:00:00Z'));
  assert.ok(result.issues.some(issue => issue.code === 'tracking_after_delivery'));
});
test('reports duplicate delivery confirmations without treating them as fatal', () => {
  const result = inspectShipmentIntegrity({ id: 'o1', status: 'delivered' }, [at('d1', 'delivery_confirmed', '2026-12-19T00:00:00Z'), at('d2', 'delivery_confirmed', '2026-12-19T01:00:00Z')], Date.parse('2026-12-20T00:00:00Z'));
  assert.equal(result.ok, true);
  assert.ok(result.issues.some(issue => issue.code === 'duplicate_delivery_confirmation'));
});
test('ignores malformed timestamps and safely handles non-array events', () => {
  const result = inspectShipmentIntegrity({ id: 'o1', status: 'paid' }, [at('bad', 'tracking_added', 'not-a-date')], Date.parse('2026-12-20T00:00:00Z'));
  assert.equal(result.checkedEventCount, 0);
  assert.deepEqual(result.issues, []);
  assert.equal(inspectShipmentIntegrity({ id: 'o1' }, null).checkedEventCount, 0);
});
test('detects when the latest shipment event disagrees with order tracking fields', () => {
  const result = inspectShipmentIntegrity({ id: 'o1', status: 'shipped', carrier: 'UPS', tracking_number: '1Z999AA123' }, [at('s1', 'tracking_added', '2026-12-19T00:00:00Z', { carrier: 'FedEx', tracking_number: '123456789' })], Date.parse('2026-12-20T00:00:00Z'));
  assert.equal(result.ok, false);
  assert.ok(result.issues.some(issue => issue.code === 'tracking_details_out_of_sync'));
});
test('does not flag equivalent tracking identifiers with formatting differences', () => {
  const result = inspectShipmentIntegrity({ id: 'o1', status: 'shipped', carrier: 'UPS', tracking_number: '1Z 999-AA123' }, [at('s1', 'tracking_added', '2026-12-19T00:00:00Z', { carrier: 'ups', tracking_number: '1z999aa123' })], Date.parse('2026-12-20T00:00:00Z'));
  assert.equal(result.ok, true);
  assert.equal(result.issues.length, 0);
});
