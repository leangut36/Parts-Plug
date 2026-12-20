'use strict';

// Advisory consistency checks for the order timeline. These checks never mutate
// orders or override the server's authoritative status.
function inspectShipmentIntegrity(order, events = [], nowMs = Date.now()) {
  if (!order || typeof order.id !== 'string' || !order.id) return null;
  if (!Number.isFinite(nowMs)) return null;
  const rows = (Array.isArray(events) ? events : [])
    .filter(event => event && event.order_id === order.id && typeof event.created_at === 'string')
    .map(event => ({ event, time: Date.parse(event.created_at) }))
    .filter(item => Number.isFinite(item.time));
  const past = rows.filter(item => item.time <= nowMs);
  const shipments = past.filter(({ event }) =>
    event.event_type === 'tracking_added' || event.event_type === 'tracking_updated');
  const deliveries = past.filter(({ event }) =>
    event.event_type === 'delivery_confirmed' || event.to_status === 'delivered');
  const futureTrackingCount = rows.filter(item =>
    item.time > nowMs && (item.event.event_type === 'tracking_added' || item.event.event_type === 'tracking_updated')).length;
  const status = String(order.status || '').toLowerCase();
  const issues = [];
  const hasOrderTracking = Boolean(String(order.trackingNumber || order.tracking_number || '').trim());
  if (status === 'shipped' && shipments.length === 0 && !hasOrderTracking) {
    issues.push({ code: 'shipped_without_tracking', severity: 'warning', label: 'Shipped order has no tracking details' });
  }
  if (deliveries.length > 1) {
    issues.push({ code: 'duplicate_delivery_confirmation', severity: 'info', label: 'Multiple delivery confirmations recorded' });
  }
  if (futureTrackingCount > 0) {
    issues.push({ code: 'future_tracking_event', severity: 'warning', label: 'A tracking update is dated in the future' });
  }
  if (deliveries.length && shipments.length) {
    const latestShipment = Math.max(...shipments.map(item => item.time));
    const firstDelivery = Math.min(...deliveries.map(item => item.time));
    if (latestShipment > firstDelivery) {
      issues.push({ code: 'tracking_after_delivery', severity: 'warning', label: 'Tracking was updated after delivery was confirmed' });
    }
  }
  return {
    ok: issues.every(issue => issue.severity !== 'warning'),
    issues,
    checkedEventCount: past.length,
    futureTrackingCount
  };
}

module.exports = { inspectShipmentIntegrity };
