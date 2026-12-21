'use strict';

const ALLOWED_STATUSES = new Set([
  'label_created',
  'shipped',
  'in_transit',
  'out_for_delivery',
  'delivered',
  'exception',
]);

function normalizeShipmentTimeline(events) {
  if (!Array.isArray(events)) return [];
  const byId = new Map();
  for (const event of events) {
    if (!event || typeof event !== 'object') continue;
    const id = typeof event.id === 'string' ? event.id.trim() : '';
    const status = typeof event.status === 'string' ? event.status.trim().toLowerCase() : '';
    const occurredAt = typeof event.occurred_at === 'string' ? event.occurred_at : '';
    const timestamp = Date.parse(occurredAt);
    if (!id || !ALLOWED_STATUSES.has(status) || !Number.isFinite(timestamp)) continue;
    const normalized = {
      id,
      status,
      occurred_at: new Date(timestamp).toISOString(),
      description: typeof event.description === 'string' ? event.description.trim().slice(0, 240) : '',
      location: typeof event.location === 'string' ? event.location.trim().slice(0, 120) : '',
    };
    const previous = byId.get(id);
    if (!previous || Date.parse(normalized.occurred_at) > Date.parse(previous.occurred_at)) {
      byId.set(id, normalized);
    }
  }
  return [...byId.values()].sort((a, b) =>
    Date.parse(a.occurred_at) - Date.parse(b.occurred_at) || a.id.localeCompare(b.id)
  );
}

module.exports = { normalizeShipmentTimeline, ALLOWED_STATUSES };
