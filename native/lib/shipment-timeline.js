'use strict';

const ALLOWED_STATUSES = new Set([
  'label_created', 'shipped', 'in_transit', 'out_for_delivery', 'delivered', 'exception'
]);
const STATUS_LABELS = Object.freeze({
  label_created: 'Label created', shipped: 'Shipped', in_transit: 'In transit',
  out_for_delivery: 'Out for delivery', delivered: 'Delivered', exception: 'Delivery exception'
});

function cleanText(value, maxLength) {
  if (typeof value !== 'string') return '';
  return value.replace(/[\x00-\x1f\x7f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

function normalizeShipmentTimeline(events, options = {}) {
  if (!Array.isArray(events)) return [];
  const limit = Number.isSafeInteger(options.limit) && options.limit > 0 && options.limit <= 100 ? options.limit : 50;
  const byId = new Map();
  for (const event of events) {
    if (!event || typeof event !== 'object' || Array.isArray(event)) continue;
    const id = cleanText(event.id, 80);
    const status = typeof event.status === 'string' ? event.status.trim().toLowerCase() : '';
    const occurredAt = typeof event.occurred_at === 'string' ? event.occurred_at : '';
    const timestamp = Date.parse(occurredAt);
    if (!id || !ALLOWED_STATUSES.has(status) || !Number.isFinite(timestamp)) continue;
    const normalized = {
      id,
      status,
      occurred_at: new Date(timestamp).toISOString(),
      description: cleanText(event.description, 240),
      location: cleanText(event.location, 120),
    };
    const previous = byId.get(id);
    if (!previous || timestamp > Date.parse(previous.occurred_at)) byId.set(id, normalized);
  }
  return [...byId.values()]
    .sort((a, b) => Date.parse(a.occurred_at) - Date.parse(b.occurred_at) || a.id.localeCompare(b.id))
    .slice(-limit);
}

// A delivered state is shown only when the newest accepted carrier event says delivered.
function getShipmentTrackingSummary(events, options = {}) {
  const timeline = normalizeShipmentTimeline(events, options);
  const latest = timeline.length ? timeline[timeline.length - 1] : null;
  return {
    timeline,
    currentStatus: latest ? latest.status : 'unknown',
    currentStatusLabel: latest ? STATUS_LABELS[latest.status] : 'Tracking not available',
    latestEventAt: latest ? latest.occurred_at : null,
    latestLocation: latest ? latest.location || null : null,
    delivered: Boolean(latest && latest.status === 'delivered'),
    hasException: timeline.some(event => event.status === 'exception'),
  };
}

module.exports = { normalizeShipmentTimeline, getShipmentTrackingSummary, ALLOWED_STATUSES, STATUS_LABELS };
