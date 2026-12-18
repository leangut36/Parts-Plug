'use strict';

const FOLLOW_UP_AFTER_HOURS = 72;

function shipmentAttention(order, events = [], now = Date.now()) {
  if (!order || typeof order.id !== 'string') return { state: 'unavailable', ageHours: null };
  const status = String(order.status || '').toLowerCase();
  if (['delivered', 'cancelled', 'refunded'].includes(status)) {
    return { state: 'complete', ageHours: null };
  }

  // Recorded shipment activity is stronger evidence than a lagging order status.
  // A paid row can remain paid briefly after the shipment RPC records tracking.
  const shipments = (Array.isArray(events) ? events : [])
    .filter(event => event && event.order_id === order.id &&
      ['tracking_added', 'shipped'].includes(String(event.event_type || '').toLowerCase()))
    .map(event => Date.parse(event.created_at))
    .filter(timestamp => Number.isFinite(timestamp) && timestamp <= now)
    .sort((a, b) => b - a);

  if (shipments.length) {
    const ageHours = Math.floor((now - shipments[0]) / 3600000);
    return {
      state: ageHours >= FOLLOW_UP_AFTER_HOURS ? 'follow_up' : 'tracking_recorded',
      ageHours
    };
  }
  if (status === 'paid') return { state: 'awaiting_dispatch', ageHours: null };
  return { state: 'tracking_unavailable', ageHours: null };
}

module.exports = { FOLLOW_UP_AFTER_HOURS, shipmentAttention };
