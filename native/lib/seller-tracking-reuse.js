'use strict';

function normalizeTracking(value) {
  return typeof value === 'string' ? value.replace(/[\\s-]/g, '').toUpperCase() : '';
}

// Detect duplicate active parcels in one seller's test-order queue. A newer
// tracking correction supersedes the order-row fallback, including bad values.
function summarizeSellerTrackingReuse(orders, events, sellerId, now = Date.now()) {
  if (!Array.isArray(orders) || typeof sellerId !== 'string' || !sellerId.trim() || !Number.isFinite(now)) {
    return { count: 0, orderIds: [] };
  }
  const groups = new Map();
  const seen = new Set();
  for (const order of orders) {
    if (!order || typeof order.id !== 'string' || !order.id || seen.has(order.id)) continue;
    seen.add(order.id);
    if ((order.seller_id || order.sellerId) !== sellerId ||
        !(order.test_mode === true || order.testMode === true) ||
        String(order.status || '').toLowerCase() !== 'shipped') continue;
    const history = (Array.isArray(events) ? events : [])
      .filter(event => event && event.order_id === order.id &&
        ['shipped', 'tracking_added', 'tracking_updated'].includes(String(event.event_type || '').toLowerCase()))
      .map(event => ({ event, time: Date.parse(event.created_at) }))
      .filter(item => Number.isFinite(item.time) && item.time <= now)
      .sort((a, b) => b.time - a.time || String(b.event.id || '').localeCompare(String(a.event.id || '')));
    const latest = history[0]?.event;
    const carrier = String(latest ? latest.carrier : order.carrier || '').toLowerCase().replace(/[^a-z]/g, '');
    const number = normalizeTracking(latest ? latest.tracking_number : (order.tracking_number || order.trackingNumber));
    if (!['ups', 'usps', 'fedex', 'dhl'].includes(carrier) || !/^[A-Z0-9]{8,40}$/.test(number)) continue;
    const key = carrier + ':' + number;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(order.id);
  }
  const orderIds = [...new Set([...groups.values()].filter(ids => ids.length > 1).flat())].sort();
  return { count: orderIds.length, orderIds };
}

module.exports = { summarizeSellerTrackingReuse };
