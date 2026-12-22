'use strict';

const { orderEventLabel, formatOrderAmount } = require('./order-tracking');

const MAX_SHARED_EVENTS = 12;
const MAX_TRACKING_LENGTH = 40;

function safeText(value, maxLength = 160) {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

// Builds a user-initiated, privacy-conscious order activity receipt. It deliberately
// excludes account IDs, addresses, email, private dispute notes, and evidence paths.
function buildOrderActivityShareText(order, events = [], nowMs = Date.now()) {
  if (!order || typeof order.id !== 'string' || !order.id.trim() || !Number.isFinite(nowMs)) return null;
  const role = order.role === 'seller' ? 'Sale' : order.role === 'buyer' ? 'Purchase' : null;
  if (!role) return null;
  const status = safeText(String(order.status || '').toUpperCase(), 32);
  if (!status) return null;
  const created = Date.parse(order.createdAt || order.created_at || '');
  const lines = [
    `PartsPlug ${role} activity`,
    `Status: ${status}`,
    `Amount: ${formatOrderAmount(order)}`
  ];
  if (Number.isFinite(created) && created <= nowMs) lines.push(`Order date: ${new Date(created).toISOString()}`);

  const rows = (Array.isArray(events) ? events : [])
    .filter(event => event && event.order_id === order.id && (typeof event.id === 'string' || typeof event.id === 'number') && String(event.id).length > 0)
    .map((event, index) => ({ event, index, time: Date.parse(event.created_at || '') }))
    .filter(item => Number.isFinite(item.time) && item.time <= nowMs)
    .sort((a, b) => a.time - b.time || a.index - b.index)
    .slice(-MAX_SHARED_EVENTS);

  if (rows.length) {
    lines.push('', 'Recorded activity:');
    for (const { event, time } of rows) {
      const label = safeText(orderEventLabel(event.event_type), 64);
      const eventStatus = safeText(event.to_status || '', 32);
      lines.push(`• ${label}${eventStatus ? ` (${eventStatus})` : ''} — ${new Date(time).toISOString()}`);
      const carrierValue = typeof event.carrier === 'string' ? event.carrier.trim() : '';
      const trackingValue = typeof event.tracking_number === 'string' ? event.tracking_number.trim() : '';
      const carrier = /^(UPS|USPS|FedEx|DHL)$/i.test(carrierValue) ? carrierValue : '';
      const tracking = /^[A-Za-z0-9 -]{8,40}$/.test(trackingValue) && !/[\u0000-\u001f\u007f]/.test(trackingValue) ? trackingValue : '';
      if (carrier && tracking) lines.push(`  ${carrier}: ${tracking}`);
    }
  } else {
    lines.push('', 'No shipment activity has been recorded yet.');
  }
  lines.push('', 'Shared by the account holder. Carrier scans are not independently verified by PartsPlug.');
  return lines.join('\n').slice(0, 6000);
}

module.exports = { buildOrderActivityShareText, MAX_SHARED_EVENTS };