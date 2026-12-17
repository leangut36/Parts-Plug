'use strict';

const FOLLOW_UP_AFTER_HOURS = 72;

function shipmentAttention(order, events = [], now = Date.now()) {
  if (!order || typeof order.id !== 'string') return { state: 'unavailable', ageHours: null };
  const status = String(order.status || '').toLowerCase();
  if (['delivered', 'cancelled', 'refunded'].includes(status)) {
    return { state: 'complete', ageHours: null };
  }
  if (status === 'paid') return { state: 'awaiting_dispatch', ageHours: null };
  const shipments = (Array.isArray(events) ? events : [])
    .filter(event => event && event.order_id === order.id &&
      ['tracking_added', 'shipped'].includes(String(event.event_type || '').toLowerCase()))
    .map(event => Date.parse(event.created_at))
    .filter(timestamp => Number.isFinite(timestamp) && timestamp <= now)
    .sort((a, b) => b - a);
  if (!shipments.length) return { state: 'tracking_unavailable', ageHours: null };
  const ageHours = Math.floor((now - shipments[0]) / 3600000);
  return {
    state: ageHours >= FOLLOW_UP_AFTER_HOURS ? 'follow_up' : 'tracking_recorded',
    ageHours
  };
}

module.exports = { FOLLOW_UP_AFTER_HOURS, shipmentAttention };
