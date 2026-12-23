'use strict';

const { shipmentAttention } = require('./shipment-attention');
const { inspectShipmentIntegrity } = require('./shipment-integrity');

const TERMINAL = new Set(['delivered', 'cancelled', 'refunded']);
const PRIORITY = { dispatch_overdue: 0, tracking_integrity: 1, carrier_follow_up: 2, tracking_missing: 3 };

function summarizeShipmentExceptions(orders, events, userId, now = Date.now()) {
  if (!Array.isArray(orders) || typeof userId !== 'string' || !userId || !Number.isFinite(now)) {
    return { total: 0, dispatchOverdue: 0, trackingIntegrity: 0, carrierFollowUp: 0, trackingMissing: 0, items: [] };
  }
  const rows = [];
  const seen = new Set();
  for (const order of orders) {
    if (!order || typeof order.id !== 'string' || !order.id || seen.has(order.id)) continue;
    seen.add(order.id);
    if (order.testMode !== true || !['buyer', 'seller'].includes(order.role) ||
        (order.role === 'buyer' ? order.buyerId : order.sellerId) !== userId ||
        TERMINAL.has(String(order.status || '').toLowerCase())) continue;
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
    } else if (attention.state === 'tracking_unavailable' && String(order.status).toLowerCase() === 'shipped') {
      item = { kind: 'tracking_missing', severity: 'warning', label: 'Tracking details missing', detail: 'The order is marked shipped but has no usable tracking event.', ageHours: null };
    }
    if (item) rows.push({ orderId: order.id, role: order.role, status: order.status, ...item });
  }
  rows.sort((a, b) => PRIORITY[a.kind] - PRIORITY[b.kind] || (b.ageHours || 0) - (a.ageHours || 0) || a.orderId.localeCompare(b.orderId));
  return {
    total: rows.length,
    dispatchOverdue: rows.filter(row => row.kind === 'dispatch_overdue').length,
    trackingIntegrity: rows.filter(row => row.kind === 'tracking_integrity').length,
    carrierFollowUp: rows.filter(row => row.kind === 'carrier_follow_up').length,
    trackingMissing: rows.filter(row => row.kind === 'tracking_missing').length,
    items: rows
  };
}

module.exports = { summarizeShipmentExceptions };
