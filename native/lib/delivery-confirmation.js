'use strict';

function deliveryConfirmationRequest(order, events = [], nowMs = Date.now()) {
  const orderId = typeof order?.id === 'string' ? order.id.trim() : '';
  if (!orderId) return { ok: false, error: 'Order could not be identified.' };
  const role = String(order.role || '').trim().toLowerCase();
  const status = String(order.status || '').trim().toLowerCase();
  if (role !== 'buyer' || order.testMode !== true || status !== 'shipped') {
    return { ok: false, error: 'Only the buyer can confirm delivery of a shipped test order.' };
  }
  // A status label alone is not enough to ask a buyer to attest to delivery.
  // Require a persisted, order-scoped shipment event and ignore future-dated records.
  const validEvents = Array.isArray(events) ? events : [];
  const alreadyDelivered = validEvents.some(event => {
    if (!event || event.order_id !== orderId) return false;
    const type = String(event.event_type || '').trim().toLowerCase();
    const timestamp = Date.parse(event.created_at);
    return ['delivered', 'delivery_confirmed'].includes(type) &&
      Number.isFinite(timestamp) && timestamp <= nowMs;
  });
  if (alreadyDelivered) {
    return { ok: false, error: 'Delivery has already been recorded for this order.' };
  }
  const hasShipmentRecord = validEvents.some(event => {
    if (!event || event.order_id !== orderId) return false;
    const type = String(event.event_type || '').trim().toLowerCase();
    if (!['shipped', 'tracking_added', 'tracking_updated'].includes(type)) return false;
    const timestamp = Date.parse(event.created_at);
    return Number.isFinite(timestamp) && timestamp <= nowMs;
  });
  if (!hasShipmentRecord) {
    return { ok: false, error: 'Shipment activity is not available yet. Refresh the order timeline before confirming delivery.' };
  }
  return { ok: true, value: { p_order: orderId } };
}

module.exports = { deliveryConfirmationRequest };
