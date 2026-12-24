'use strict';

// Separates buyer-confirmed receipt from seller/system delivery status.
// Carrier scans are external and are never treated as buyer confirmation.
function deliveryVerification(order, events = [], nowMs = Date.now()) {
  if (!order || typeof order.id !== 'string' || !order.id) return null;
  const status = String(order.status || '').toLowerCase();
  if (['cancelled', 'refunded'].includes(status)) {
    return { state: status, title: 'Order closed', detail: 'Delivery confirmation is inactive for this order.', buyerConfirmed: false };
  }
  const rows = (Array.isArray(events) ? events : [])
    .filter(event => event && event.order_id === order.id && typeof event.created_at === 'string')
    .map(event => ({ event, time: Date.parse(event.created_at) }))
    .filter(item => Number.isFinite(item.time) && item.time <= nowMs)
    .sort((a, b) => a.time - b.time || String(a.event.id || '').localeCompare(String(b.event.id || '')));
  const buyerId = typeof order.buyerId === 'string' ? order.buyerId : (typeof order.buyer_id === 'string' ? order.buyer_id : '');
  const isDelivery = event =>
    String(event.event_type || '').toLowerCase() === 'delivered' ||
    String(event.to_status || '').toLowerCase() === 'delivered';
  const latestDelivery = rows.filter(({ event }) => isDelivery(event)).at(-1) || null;
  const latestBuyerReceipt = rows.filter(({ event }) => buyerId && event.actor_id === buyerId && (
    ['delivery_confirmed', 'delivered'].includes(String(event.event_type || '').toLowerCase()) ||
    String(event.to_status || '').toLowerCase() === 'delivered'
  )).at(-1) || null;
  if (latestBuyerReceipt && (!latestDelivery || latestBuyerReceipt.time >= latestDelivery.time)) return {
    state: 'buyer_confirmed',
    title: 'Receipt confirmed by buyer',
    detail: 'A delivery confirmation was recorded from the buyer account. Carrier scans are not independently verified.',
    buyerConfirmed: true,
    confirmedAt: latestBuyerReceipt.event.created_at
  };
  if (status === 'delivered' || latestDelivery) return {
    state: 'awaiting_buyer_confirmation',
    title: 'Delivery recorded · buyer confirmation pending',
    detail: 'The order is marked delivered, but no buyer receipt confirmation is recorded after the latest delivery event. Keep order messages and shipment evidence if anything is wrong.',
    buyerConfirmed: false,
    recordedAt: latestDelivery?.event.created_at || null
  };
  if (status === 'shipped' || rows.some(({ event }) => ['shipped', 'tracking_added', 'tracking_updated'].includes(String(event.event_type || '').toLowerCase()))) {
    return { state: 'in_transit', title: 'Shipment in progress', detail: 'Use the carrier link for external tracking. PartsPlug has not independently verified carrier scans.', buyerConfirmed: false };
  }
  return { state: 'awaiting_shipment', title: 'Awaiting dispatch', detail: 'Buyer receipt confirmation becomes available after the order is shipped.', buyerConfirmed: false };
}

module.exports = { deliveryVerification };
