'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { validateShipmentUpdate } = require('../lib/shipment-update');
const order = { id: 'order-1', seller_id: 'seller-1', status: 'paid', test_mode: true };

test('normalizes carrier and tracking number into RPC arguments', () => {
  assert.deepEqual(validateShipmentUpdate(order, ' UPS ', '1z 999-aa1 23', 'seller-1'), {
    ok: true, value: { p_order_id: 'order-1', p_carrier: 'ups', p_tracking_number: '1Z999AA123' }
  });
});
test('rejects buyers and unrelated users', () => {
  assert.equal(validateShipmentUpdate(order, 'ups', '12345678', 'buyer-1').ok, false);
  assert.equal(validateShipmentUpdate(order, 'ups', '12345678', null).ok, false);
});
test('rejects non-test orders and orders that are not awaiting dispatch', () => {
  assert.equal(validateShipmentUpdate({ ...order, test_mode: false }, 'ups', '12345678', 'seller-1').ok, false);
  for (const status of ['shipped', 'delivered', 'cancelled', 'refunded']) {
    assert.equal(validateShipmentUpdate({ ...order, status }, 'ups', '12345678', 'seller-1').ok, false);
  }
});
test('accepts supported carriers and rejects unsafe tracking values', () => {
  for (const carrier of ['ups', 'usps', 'fedex', 'dhl']) assert.equal(validateShipmentUpdate(order, carrier, '12345678', 'seller-1').ok, true);
  for (const tracking of ['', '1234567', '12345678&redirect=evil', 'a'.repeat(41)]) {
    assert.equal(validateShipmentUpdate(order, 'ups', tracking, 'seller-1').ok, false);
  }
  assert.equal(validateShipmentUpdate(order, 'unknown', '12345678', 'seller-1').ok, false);
});
