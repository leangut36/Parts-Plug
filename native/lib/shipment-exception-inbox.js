'use strict';

const { shipmentAttention } = require('./shipment-attention');
const { inspectShipmentIntegrity } = require('./shipment-integrity');

const TERMINAL = new Set(['delivered', 'cancelled', 'refunded']);
const PRIORITY = { dispatch_overdue: 0, tracking_integrity: 1, tracking_reused: 2, carrier_follow_up: 3, tracking_missing: 4 };

function normalizeTracking(value) {
  return typeof value === 'string' ? value.replace(/[\s-]/g, '').toUpperCase() : '';
}

function currentTracking(order, events, now) {
  const history = (Array.isArray(events) ? events : [])
    .filter(event => event && event.order_id === order.id &&
      ['shipped', 'tracking_added', 'tracking_updated'].includes(String(event.event_type || '').toLowerCase()))
    .map(event => ({ event, time: Date.parse(event.created_at) }))
    .filter(item => Number.isFinite(item.time) && item.time <= now)
    .sort((a, b) => b.time - a.time);
  const latest = history[0]?.event;
  const carrier = normalizeTracking(latest ? latest.carrier : order.carrier);
  const number = normalizeTracking(latest ? latest.tracking_number : (order.trackingNumber || order.tracking_number));
  if (!carrier || !/^[A-Z0-9]{8,40}$/.test(number)) return null;
  return { carrier, number };
}

// Advisory checks only: these results never mutate orders or override server status.
function summarizeShipmentExceptions(orders, events, userId, now = Date.now()) {
  if (!Array.isArray(orders) || typeof userId !== 'string' || !userId || !Number.isFinite(now)) {
    return { total: 0, dispatchOverdue: 0, trackingIntegrity: 0, trackingReused: 0, carrierFollowUp: 0, trackingMissing: 0, items: [] };
  }
  const rows = [];
  const seen = new Set();
  const sellerTracking = new Map();
  for (const order of orders) {
    if (!order || typeof order.id !== 'string' || !order.id || seen.has(order.id)) continue;
    seen.add(order.id);
    if (order.testMode !== true || !['buyer', 'seller'].includes(order.role) ||
        (order.role === 'buyer' ? order.buyerId : order.sellerId) !== userId ||
        TERMINAL.has(String(order.status || '').toLowerCase())) continue;
    if (order.role === 'seller' && String(order.status || '').toLowerCase() === 'shipped') {
      const tracking = currentTracking(order, events, now);
      if (tracking) {
        const key = tracking.carrier + ':' + tracking.number;
        if (!sellerTracking.has(key)) sellerTracking.set(key, []);
        sellerTracking.get(key).push(order.id);
      }
    }
    const integrity = inspectShipmentIntegrity(order, events, now);
    const attention = shipmentAttention(order, events, now);
    let item = null;
    if (String(order.status).toLowerCase() === 'paid' && order.dispatchPromise?.state === 'dispatch_overdue') {
      item = { kind: 'dispatch_overdue', severity: 'urgent', label: 'Seller dispatch deadline passed', detail: 'The advertised handling window has elapsed.', ageHours: Math.abs(Number(order.dispatchPromise.remainingHours) || 0) };
    } else if (integrity?.issues?.some(issue => issue.severity === 'warning' && issue.code !== 'shipped_without_tracking')) {
      const issue = integrity.issues.find(value => value.severity === 'warning' && value.code !== 'shipped_without_tracking');
      item = { kind: 'tracking_integrity', severity: 'urgent', label: 'Review shipment record', detail: issue.label, ageHours: null };
    } else if (attention.state === 'follow_up') {
      item = { kind: 'carrier_follow_up', severity: 'warning', label: 'Check carrier progress', detail: 'No newer shipment event has been recorded for at least 72 hours. Carrier scans are not verified by PartsPlug.', ageHours: attention.ageHours };
    } else if (attention.state === 'tracking_unavailable' && String(order.status).toLowerCase() === 'shipped' && !currentTracking(order, events, now)) {
      item = { kind: 'tracking_missing', severity: 'warning', label: 'Tracking details missing', detail: 'The order is marked shipped but has no usable tracking event.', ageHours: null };
    }
    if (item) rows.push({ orderId: order.id, role: order.role, status: order.status, ...item });
  }
  for (const [key, orderIds] of sellerTracking) {
    if (orderIds.length < 2) continue;
    for (const orderId of orderIds) {
      rows.push({
        orderId, role: 'seller', status: 'shipped', kind: 'tracking_reused', severity: 'warning',
        label: 'Tracking number appears on multiple orders',
        detail: 'The same carrier and tracking number is recorded on multiple active seller orders. Confirm this is intentional before relying on the shipment record.',
        ageHours: null
      });
    }
  }
  rows.sort((a, b) => PRIORITY[a.kind] - PRIORITY[b.kind] || (b.ageHours || 0) - (a.ageHours || 0) || a.orderId.localeCompare(b.orderId));
  return {
    total: rows.length,
    dispatchOverdue: rows.filter(row => row.kind === 'dispatch_overdue').length,
    trackingIntegrity: rows.filter(row => row.kind === 'tracking_integrity').length,
    trackingReused: rows.filter(row => row.kind === 'tracking_reused').length,
    carrierFollowUp: rows.filter(row => row.kind === 'carrier_follow_up').length,
    trackingMissing: rows.filter(row => row.kind === 'tracking_missing').length,
    items: rows
  };
}

module.exports = { summarizeShipmentExceptions };
