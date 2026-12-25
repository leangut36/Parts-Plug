'use strict';

const STAGES = Object.freeze([
  { key: 'placed', label: 'Order placed' },
  { key: 'shipped', label: 'Shipped' },
  { key: 'delivered', label: 'Delivered' }
]);

function summarizeShipmentProgress(order, events = [], nowMs = Date.now()) {
  if (!order || typeof order.id !== 'string' || !order.id) return null;
  const status = String(order.status || '').toLowerCase();
  const terminal = status === 'cancelled' || status === 'refunded';
  const validEvents = (Array.isArray(events) ? events : [])
    .filter(e => e && e.order_id === order.id && typeof e.created_at === 'string')
    .map(e => ({ ...e, time: Date.parse(e.created_at) }))
    // Do not let future-dated or malformed events advance the buyer-facing timeline.
    .filter(e => Number.isFinite(e.time) && e.time <= nowMs)
    .sort((a, b) => a.time - b.time || String(a.id || '').localeCompare(String(b.id || '')));
  const placed = validEvents.find(e => e.event_type === 'order_created' || e.to_status === 'paid') || null;
  // Tracking can be corrected after dispatch; the latest recorded event is authoritative.
  const shipped = validEvents.filter(e => ['shipped', 'tracking_added', 'tracking_updated'].includes(String(e.event_type || '').toLowerCase())).at(-1) || null;
  const delivered = validEvents.filter(e => String(e.to_status || '').toLowerCase() === 'delivered' || ['delivered', 'delivery_confirmed'].includes(String(e.event_type || '').toLowerCase())).at(-1) || null;
  const stage = terminal ? -1 : (status === 'delivered' || delivered ? 2 : (status === 'shipped' || shipped ? 1 : 0));
  const integrityWarnings = [];
  if (!terminal && status === 'delivered' && !delivered) integrityWarnings.push({ code: 'delivered_status_without_event', title: 'Delivery audit event missing', detail: 'The order is marked delivered, but no matching delivery event is available in its activity history.' });
  if (!terminal && delivered && status !== 'delivered') integrityWarnings.push({ code: 'delivery_event_status_mismatch', title: 'Delivery status is syncing', detail: 'A delivery event is recorded, but the order status has not yet changed to delivered.' });
  if (!terminal && status === 'shipped' && !shipped) integrityWarnings.push({ code: 'shipped_status_without_event', title: 'Dispatch activity missing', detail: 'The order is marked shipped, but no matching shipment event is available in its activity history.' });
  const date = e => e ? new Date(e.time).toISOString() : null;
  return {
    terminalStatus: terminal ? status : null,
    integrityWarnings,
    currentStage: terminal ? status : STAGES[stage].key,
    stages: STAGES.map((item, index) => ({
      ...item,
      complete: !terminal && index <= stage,
      timestamp: index === 0 ? date(placed) || order.created_at || null : index === 1 ? date(shipped) : date(delivered)
    })),
    hasTracking: !terminal && Boolean(shipped && String(shipped.carrier || '').trim() && String(shipped.tracking_number || '').trim()),
    trackingEventId: shipped && shipped.id ? String(shipped.id) : null
  };
}

module.exports = { STAGES, summarizeShipmentProgress };
