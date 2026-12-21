'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { CARRIERS, validateShipment } = require('../lib/shipping');

const paidTestSale = { id: 'order-1', role: 'seller', status: 'paid', testMode: true };

test('accepts a valid seller shipment and normalizes carrier', () => {
  assert.deepEqual(validateShipment(paidTestSale, 'fedex', '1234567890'), {
    ok: true, value: { p_order: 'order-1', p_carrier: 'FedEx', p_tracking: '1234567890' }
  });
});
test('rejects buyer shipment attempts', () => {
  assert.equal(validateShipment({ ...paidTestSale, role: 'buyer' }, 'UPS', '12345678').ok, false);
});
test('rejects non-test orders', () => {
  assert.equal(validateShipment({ ...paidTestSale, testMode: false }, 'UPS', '12345678').ok, false);
});
test('rejects unpaid or already shipped orders', () => {
  assert.equal(validateShipment({ ...paidTestSale, status: 'pending' }, 'UPS', '12345678').ok, false);
  assert.equal(validateShipment({ ...paidTestSale, status: 'shipped' }, 'UPS', '12345678').ok, false);
});
test('accepts only supported carriers', () => {
  for (const carrier of CARRIERS) assert.equal(validateShipment(paidTestSale, carrier, '12345678').ok, true);
  assert.equal(validateShipment(paidTestSale, 'Other', '12345678').ok, false);
});
test('enforces tracking number boundaries and characters', () => {
  for (const value of ['1234567', '12345678901234567890123456789012345678901', '1234-678']) {
    assert.equal(validateShipment(paidTestSale, 'UPS', value).ok, false);
  }
  assert.equal(validateShipment(paidTestSale, 'UPS', 'AB123456').ok, true);
});

test('normalizes presentation separators in tracking numbers', () => {
  assert.deepEqual(validateShipment(paidTestSale, 'UPS', '  1Z 999-AA1 23 '), {
    ok: true, value: { p_order: 'order-1', p_carrier: 'UPS', p_tracking: '1Z999AA123' }
  });
  assert.equal(validateShipment(paidTestSale, 'USPS', '9400/1234').ok, false);
});

test('rejects missing, blank and non-string order identities before creating RPC arguments', () => {
  for (const order of [null, {}, { ...paidTestSale, id: '' }, { ...paidTestSale, id: '   ' }, { ...paidTestSale, id: 42 }]) {
    assert.equal(validateShipment(order, 'UPS', '12345678').ok, false);
  }
});
test('trims a valid order identity in the shipment RPC payload', () => {
  assert.deepEqual(validateShipment({ ...paidTestSale, id: ' order-2 ' }, 'UPS', '12345678'), {
    ok: true, value: { p_order: 'order-2', p_carrier: 'UPS', p_tracking: '12345678' }
  });
});
