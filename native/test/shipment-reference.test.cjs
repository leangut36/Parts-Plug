'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { parseShipmentReference } = require('../lib/shipment-reference');

test('parses supported UPS links and infers carrier', () => {
  assert.deepEqual(parseShipmentReference('', 'https://www.ups.com/track?tracknum=1Z999AA123'), {
    ok: true, value: { carrier: 'UPS', trackingNumber: '1Z999AA123' }
  });
});
test('parses USPS, FedEx and DHL tracking links', () => {
  assert.equal(parseShipmentReference('', 'https://tools.usps.com/go/TrackConfirmAction?tLabels=94001111222233334444').value.carrier, 'USPS');
  assert.equal(parseShipmentReference('', 'https://www.fedex.com/fedextrack/?trknbr=1234567890').value.carrier, 'FedEx');
  assert.equal(parseShipmentReference('', 'https://www.dhl.com/global-en/home/tracking.html?tracking-id=1234567890').value.carrier, 'DHL');
});
test('rejects arbitrary hosts and lookalike domains', () => {
  assert.equal(parseShipmentReference('', 'https://evil.example/?tracknum=12345678').ok, false);
  assert.equal(parseShipmentReference('', 'https://www.ups.com.evil.example/?tracknum=12345678').ok, false);
});
test('rejects non-standard ports on otherwise supported carrier hosts', () => {
  assert.equal(parseShipmentReference('', 'https://www.ups.com:8443/track?tracknum=12345678').ok, false);
  assert.equal(parseShipmentReference('', 'https://www.ups.com:443/track?tracknum=12345678').ok, true);
});
test('rejects control characters and oversized tracking values from carrier links', () => {
  assert.equal(parseShipmentReference('', 'https://www.ups.com/track?tracknum=%0A12345678').ok, false);
  assert.equal(parseShipmentReference('', 'https://www.ups.com/track?tracknum=' + '1'.repeat(129)).ok, false);
});
test('rejects insecure URLs and embedded credentials', () => {
  assert.equal(parseShipmentReference('', 'http://www.ups.com/track?tracknum=12345678').ok, false);
  assert.equal(parseShipmentReference('', 'https://user:pass@www.ups.com/track?tracknum=12345678').ok, false);
});
test('rejects carrier mismatch and links without a tracking parameter', () => {
  assert.equal(parseShipmentReference('USPS', 'https://www.ups.com/track?tracknum=1Z999AA123').ok, false);
  assert.equal(parseShipmentReference('', 'https://www.ups.com/track').ok, false);
});
test('keeps valid plain tracking numbers and preserves display spacing', () => {
  assert.deepEqual(parseShipmentReference('fedex', ' 1234 5678 90 '), {
    ok: true, value: { carrier: 'fedex', trackingNumber: '1234 5678 90' }
  });
});
test('rejects malformed manual tracking values', () => {
  for (const value of ['1234567', '12345678901234567890123456789012345678901', 'AB12/3456', '12\n345678', '1234?678']) {
    assert.equal(parseShipmentReference('UPS', value).ok, false, value);
  }
  assert.equal(parseShipmentReference('UPS', '1Z999AA10123456784').ok, true);
});
test('rejects empty and malformed URL input', () => {
  assert.equal(parseShipmentReference('', '').ok, false);
  assert.equal(parseShipmentReference('', 'https://[broken').ok, false);
});
