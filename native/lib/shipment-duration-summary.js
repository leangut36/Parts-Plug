'use strict';

function summarizeShipmentDurations(order, events = [], nowMs = Date.now()) {
  if (!order || typeof order.id !== 'string' || !order.id || !Number.isFinite(nowMs)) return null;
  const rows = (Array.isArray(events) ? events : [])
    .filter(event => event && event.order_id === order.id && typeof event.created_at === 'string')
    .map(event => ({ event, time: Date.parse(event.created_at) }))
    .filter(row => Number.isFinite(row.time) && row.time <= nowMs)
    .sort((a, b) => a.time - b.time || String(a.event.id || '').localeCompare(String(b.event.id || '')));
  const first = predicate => rows.find(row => predicate(row.event)) || null;
  const placed = first(event => event.event_type === 'order_created' || event.to_status === 'paid');
  const shipped = first(event => ['shipped', 'tracking_added'].includes(String(event.event_type || '').toLowerCase()) || event.to_status === 'shipped');
  const deliveredRows = rows.filter(row => ['delivered', 'delivery_confirmed'].includes(String(row.event.event_type || '').toLowerCase()) || String(row.event.to_status || '').toLowerCase() === 'delivered');
  const delivered = deliveredRows[0] || null;
  const hours = (start, end) => start && end && end.time >= start.time
    ? Math.round((end.time - start.time) / 360000) / 10 : null;
  const dispatchHours = hours(placed, shipped);
  const transitHours = hours(shipped, delivered);
  const totalHours = hours(placed, delivered);
  const terminal = ['cancelled', 'refunded'].includes(String(order.status || '').toLowerCase());
  return {
    dispatchHours: terminal ? null : dispatchHours,
    transitHours: terminal ? null : transitHours,
    totalHours: terminal ? null : totalHours,
    dispatchLabel: dispatchHours === null ? null : dispatchHours < 24 ? dispatchHours + ' hour(s)' : (dispatchHours / 24).toFixed(1) + ' day(s)',
    transitLabel: transitHours === null ? null : transitHours < 24 ? transitHours + ' hour(s)' : (transitHours / 24).toFixed(1) + ' day(s)',
    completed: Boolean(delivered && !terminal),
    checkpointCount: rows.length
  };
}

module.exports = { summarizeShipmentDurations };
