'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { deliveryVerification } = require('../lib/delivery-verification');

const now = Date.parse('2026-12-24T12:00:00Z');
const order = { id: 'order-1', buyerId: 'buyer-1', status: 'shipped' };
const event = (id, event_type, actor_id, created_at = '2026-12-23T12:00:00Z', to_status = null) =>
  ({ id, order_id: 'order-1', event_type, actor_id, created_at, to_status });

test('shows awaiting dispatch before shipment', () => {
  assert.equal(deliveryVerification({ ...order, status: 'paid' }, [], now).state, 'awaiting_shipment');
});
test('shows in transit without claiming carrier verification', () => {
  const result = deliveryVerification(order, [event('1', 'tracking_added', 'seller-1')], now);
  assert.equal(result.state, 'in_transit');
  assert.match(result.detail, /not independently verified/);
});
test('does not confuse seller delivery record with buyer confirmation', () => {
  const result = deliveryVerification({ ...order, status: 'delivered' }, [event('2', 'delivered', 'seller-1')], now);
  assert.equal(result.state, 'awaiting_buyer_confirmation');
  assert.equal(result.buyerConfirmed, false);
});
test('recognizes only a receipt event authored by the buyer', () => {
  const result = deliveryVerification(order, [event('3', 'delivery_confirmed', 'buyer-1')], now);
  assert.equal(result.state, 'buyer_confirmed');
  assert.equal(result.buyerConfirmed, true);
});
test('recognizes the database buyer status-transition audit event', () => {
  const result = deliveryVerification(order, [event('6', 'status_changed', 'buyer-1', '2026-12-23T12:00:00Z', 'delivered')], now);
  assert.equal(result.state, 'buyer_confirmed');
});
test('ignores other orders, malformed dates and terminal orders', () => {
  const result = deliveryVerification({ ...order, status: 'refunded' }, [
    { ...event('4', 'delivery_confirmed', 'buyer-1'), order_id: 'other' },
    event('5', 'delivery_confirmed', 'buyer-1', 'not-a-date')
  ], now);
  assert.equal(result.state, 'refunded');
  assert.equal(result.buyerConfirmed, false);
});
test('handles missing and invalid input safely', () => {
  assert.equal(deliveryVerification(null, [], now), null);
  assert.equal(deliveryVerification({ id: 'order-1', status: 'pending' }, [], now).state, 'awaiting_shipment');
});
test('future buyer receipt cannot confirm delivery', () => {
  const result = deliveryVerification({ ...order, status: 'delivered' }, [event('future', 'delivery_confirmed', 'buyer-1', '2026-12-25T12:00:00Z')], now);
  assert.equal(result.state, 'awaiting_buyer_confirmation');
  assert.equal(result.buyerConfirmed, false);
});
test('buyer receipt must follow the latest seller delivery event', () => {
  const result = deliveryVerification({ ...order, status: 'delivered' }, [
    event('receipt-old', 'delivery_confirmed', 'buyer-1', '2026-12-23T12:00:00Z'),
    event('delivery-new', 'delivered', 'seller-1', '2026-12-24T10:00:00Z')
  ], now);
  assert.equal(result.state, 'awaiting_buyer_confirmation');
  assert.equal(result.recordedAt, '2026-12-24T10:00:00Z');
});
test('latest buyer receipt after delivery correction confirms receipt', () => {
  const result = deliveryVerification({ ...order, status: 'delivered' }, [
    event('delivery', 'delivered', 'seller-1', '2026-12-23T12:00:00Z'),
    event('receipt', 'delivery_confirmed', 'buyer-1', '2026-12-24T10:00:00Z')
  ], now);
  assert.equal(result.state, 'buyer_confirmed');
  assert.equal(result.confirmedAt, '2026-12-24T10:00:00Z');
});
test('future seller delivery event cannot mark order as delivered', () => {
  const result = deliveryVerification({ ...order, status: 'shipped' }, [event('future', 'delivered', 'seller-1', '2026-12-25T10:00:00Z')], now);
  assert.equal(result.state, 'in_transit');
});
