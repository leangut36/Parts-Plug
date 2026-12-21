'use strict';

const FOLLOW_UP_AFTER_HOURS = 72;

function shipmentAttention(order, events = [], now = Date.now()) {
  if (!order || typeof order.id !== 'string' || !order.id || !Number.isFinite(now)) {
    return { state: 'unavailable', ageHours: null };
  }
  const status = String(order.status || '').toLowerCase();
  if (['delivered', 'cancelled', 'refunded'].includes(status)) {
    return { state: 'complete', ageHours: null };
  }
  // Treat a persisted delivery event as terminal while the order row catches up.
  const delivered = (Array.isArray(events) ? events : []).some(event =>
    event && event.order_id === order.id &&
    ['delivered', 'delivery_confirmed'].includes(String(event.event_type || '').toLowerCase()) &&
    Number.isFinite(Date.parse(event.created_at)) && Date.parse(event.created_at) <= now
  );
  if (delivered) return { state: 'complete', ageHours: null };
  // A corrected tracking number is shipment activity too. The newest valid event
  // resets the follow-up clock rather than leaving a corrected shipment marked stale.
  const shipments = (Array.isArray(events) ? events : [])
    .filter(event => event && event.order_id === order.id &&
      ['tracking_added', 'tracking_updated', 'shipped'].includes(String(event.event_type || '').toLowerCase()))
    .map(event => Date.parse(event.created_at))
    .filter(timestamp => Number.isFinite(timestamp) && timestamp <= now)
    .sort((a, b) => b - a);
  if (shipments.length) {
    const ageHours = Math.floor((now - shipments[0]) / 3600000);
    return { state: ageHours >= FOLLOW_UP_AFTER_HOURS ? 'follow_up' : 'tracking_recorded', ageHours };
  }
  if (status === 'paid') return { state: 'awaiting_dispatch', ageHours: null };
  return { state: 'tracking_unavailable', ageHours: null };
}
module.exports = { FOLLOW_UP_AFTER_HOURS, shipmentAttention };
