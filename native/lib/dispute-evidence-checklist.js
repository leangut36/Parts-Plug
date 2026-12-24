'use strict';

const TRACKING_EVENTS = new Set(['shipped', 'tracking_added', 'tracking_updated']);

function hasCurrentTracking(order, events, nowMs) {
  const history = (Array.isArray(events) ? events : [])
    .filter(event => event && event.order_id === order.id &&
      TRACKING_EVENTS.has(String(event.event_type || '').toLowerCase()))
    .map(event => ({ event, time: Date.parse(event.created_at) }))
    .filter(item => Number.isFinite(item.time) && item.time <= nowMs)
    .sort((a, b) => b.time - a.time || String(b.event.id || '').localeCompare(String(a.event.id || '')));

  // A correction supersedes the old value, including when the correction is incomplete.
  if (history.length) {
    const latest = history[0].event;
    return Boolean(String(latest.carrier || '').trim() &&
      /^[A-Z0-9]{8,40}$/.test(String(latest.tracking_number || '').replace(/[\\s-]/g, '').toUpperCase()));
  }

  const carrier = String(order.carrier || '').trim();
  const number = String(order.trackingNumber || order.tracking_number || '').replace(/[\\s-]/g, '').toUpperCase();
  return Boolean(carrier && /^[A-Z0-9]{8,40}$/.test(number));
}

function disputeEvidenceChecklist(dispute, order, evidence = [], notes = [], shipmentEvents = [], nowMs = Date.now()) {
  if (!dispute || !order || dispute.orderId !== order.id) return null;
  const role = order.viewerRole;
  if (role !== 'buyer' && role !== 'seller') return null;
  const status = String(dispute.status || '').toLowerCase();
  const closed = ['resolved', 'declined'].includes(status);
  const files = Array.isArray(evidence) ? evidence.filter(item => item && item.order_id === order.id) : [];
  const messages = Array.isArray(notes) ? notes.filter(item => item && item.order_id === order.id && typeof item.body === 'string' && item.body.trim()) : [];
  const tracking = hasCurrentTracking(order, shipmentEvents, nowMs);
  const items = [
    { key: 'order', label: 'Order details', complete: Boolean(order.id && order.createdAt), detail: 'Keep the order reference and purchase date.' },
    { key: 'tracking', label: 'Current tracking or delivery record', complete: tracking || files.length > 0, detail: 'Attach the latest carrier tracking, delivery confirmation or relevant photos. Older tracking is superseded by a newer correction.' },
    { key: 'conversation', label: 'Case conversation', complete: messages.length > 0, detail: 'Keep responses factual and specific to this order.' },
    { key: 'evidence', label: 'Supporting evidence', complete: files.length > 0, detail: 'Add relevant photos or documents when they help explain the issue.' }
  ];
  const completed = items.filter(item => item.complete).length;
  const next = closed ? null : items.find(item => !item.complete) || null;
  return {
    role,
    closed,
    completed,
    total: items.length,
    items,
    nextAction: next ? { key: next.key, label: next.label, detail: next.detail } : null,
    summary: closed ? 'Case closed — retain the order record and submitted evidence.' : `${completed} of ${items.length} evidence checks complete`
  };
}

module.exports = { disputeEvidenceChecklist, hasCurrentTracking };
