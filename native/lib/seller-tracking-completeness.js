'use strict';

const TRACKING_EVENTS = new Set(['shipped', 'tracking_added', 'tracking_updated']);
const CARRIERS = new Set(['ups', 'usps', 'fedex', 'dhl']);

function summarizeSellerTrackingCompleteness(orders, events, sellerId, now = Date.now()) {
  if (!Array.isArray(orders) || !Array.isArray(events) || typeof sellerId !== 'string' || !sellerId.trim() || !Number.isFinite(now)) return { count: 0, orderIds: [] };
  const seen = new Set(); const orderIds = [];
  for (const order of orders) {
    if (!order || typeof order.id !== 'string' || !order.id || seen.has(order.id)) continue;
    seen.add(order.id);
    if ((order.seller_id || order.sellerId) !== sellerId || !(order.test_mode === true || order.testMode === true) || String(order.status || '').toLowerCase() !== 'shipped') continue;
    const history = events.filter(event => event && event.order_id === order.id && TRACKING_EVENTS.has(String(event.event_type || '').toLowerCase())).map(event => ({ event, time: Date.parse(event.created_at) })).filter(item => Number.isFinite(item.time) && item.time <= now).sort((a,b) => b.time-a.time || String(b.event.id || '').localeCompare(String(a.event.id || '')));
    const latest = history[0]?.event;
    const carrier = String(latest ? latest.carrier : order.carrier || '').toLowerCase().replace(/[^a-z]/g, '');
    const tracking = String(latest ? latest.tracking_number : (order.tracking_number || order.trackingNumber) || '').trim();
    if (!CARRIERS.has(carrier) || !tracking) orderIds.push(order.id);
  }
  return { count: orderIds.length, orderIds: orderIds.sort() };
}
module.exports = { summarizeSellerTrackingCompleteness };
