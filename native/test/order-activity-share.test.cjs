'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { buildOrderActivityShareText, MAX_SHARED_EVENTS } = require('../lib/order-activity-share');
const order = { id: 'order-1', role: 'buyer', status: 'shipped', amountCents: 1299, currency: 'USD', createdAt: '2026-12-20T10:00:00Z' };
const event = (id, type, date, extra = {}) => ({ id, order_id: 'order-1', event_type: type, created_at: date, ...extra });

test('creates a buyer-facing order activity receipt without internal identifiers', () => {
  const text = buildOrderActivityShareText(order, [event('e1', 'tracking_added', '2026-12-20T12:00:00Z', { carrier: 'UPS', tracking_number: '1Z999AA123' })], Date.parse('2026-12-21T00:00:00Z'));
  assert.match(text, /PartsPlug Purchase activity/);
  assert.match(text, /Amount: \$12\.99/);
  assert.match(text, /UPS: 1Z999AA123/);
  assert.doesNotMatch(text, /order-1|buyer_id|seller_id|@/);
});
test('excludes unrelated orders and future-dated activity', () => {
  const text = buildOrderActivityShareText(order, [
    event('other', 'tracking_added', '2026-12-20T12:00:00Z', { order_id: 'other-order', tracking_number: '123456789' }),
    event('future', 'delivered', '2026-12-22T12:00:00Z')
  ], Date.parse('2026-12-21T00:00:00Z'));
  assert.match(text, /No shipment activity/);
  assert.doesNotMatch(text, /123456789|delivered/);
});
test('limits history to the newest twelve events and keeps chronological order', () => {
  const events = Array.from({ length: 20 }, (_, i) => event(`e${i}`, 'status_changed', `2026-12-20T${String(i).padStart(2, '0')}:00:00Z`));
  const text = buildOrderActivityShareText(order, events, Date.parse('2026-12-22T00:00:00Z'));
  assert.equal((text.match(/Order status changed/g) || []).length, MAX_SHARED_EVENTS);
  assert.match(text, /2026-12-20T08:00:00\.000Z/);
  assert.doesNotMatch(text, /2026-12-20T07:00:00/);
});
test('accepts numeric database event IDs', () => {
  const numericEvent = { id: 42, order_id: 'order-1', event_type: 'tracking_added', created_at: '2026-12-20T12:00:00Z', carrier: 'USPS', tracking_number: '123456789' };
  const text = buildOrderActivityShareText(order, [numericEvent], Date.parse('2026-12-21T00:00:00Z'));
  assert.match(text, /USPS: 123456789/);
});
test('sanitizes untrusted carrier values and rejects invalid orders', () => {
  const text = buildOrderActivityShareText(order, [event('e1', 'tracking_added', '2026-12-20T12:00:00Z', { carrier: 'UPS\nInjected', tracking_number: '12345678\nsecret' })], Date.parse('2026-12-21T00:00:00Z'));
  assert.doesNotMatch(text, /Injected|secret/);
  assert.equal(buildOrderActivityShareText(null, []), null);
  assert.equal(buildOrderActivityShareText({ ...order, role: 'admin' }, []), null);
});
