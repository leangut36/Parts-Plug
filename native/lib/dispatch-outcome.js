'use strict';

const DAY_MS = 86400000;
const SHIPMENT_EVENTS = new Set(['shipped', 'tracking_added', 'tracking_updated']);

function summarizeDispatchOutcome(order, events = [], handlingDays, nowMs = Date.now()) {
  if (!order || typeof order.id !== 'string' || !order.id || order.testMode !== true ||
      !Number.isFinite(nowMs) || ['cancelled', 'refunded'].includes(String(order.status || '').toLowerCase())) {
    return { state: 'unavailable', title: '', detail: '', dueAt: null, dispatchedAt: null };
  }
  const createdAt = Date.parse(order.createdAt || order.created_at);
  const days = Number(handlingDays);
  if (!Number.isFinite(createdAt) || createdAt > nowMs || !Number.isInteger(days) || days < 1 || days > 14) {
    return { state: 'unavailable', title: '', detail: '', dueAt: null, dispatchedAt: null };
  }
  const dueAt = createdAt + days * DAY_MS;
  const dispatches = (Array.isArray(events) ? events : [])
    .filter(event => event && event.order_id === order.id &&
      SHIPMENT_EVENTS.has(String(event.event_type || '').toLowerCase()))
    .map(event => ({ event, time: Date.parse(event.created_at) }))
    .filter(item => Number.isFinite(item.time) && item.time >= createdAt && item.time <= nowMs)
    .sort((a, b) => a.time - b.time || String(a.event.id || '').localeCompare(String(b.event.id || '')));
  if (dispatches.length) {
    const time = dispatches[0].time;
    const lateHours = Math.max(0, Math.ceil((time - dueAt) / 3600000));
    return {
      state: time <= dueAt ? 'dispatched_on_time' : 'dispatched_late',
      title: time <= dueAt ? 'Seller dispatched within handling promise' : 'Seller dispatched after handling promise',
      detail: time <= dueAt
        ? 'Dispatch was recorded before the seller\'s advertised handling deadline. This is not a carrier delivery estimate.'
        : 'Dispatch was recorded ' + lateHours + ' hour(s) after the seller\'s advertised handling deadline.',
      dueAt: new Date(dueAt).toISOString(),
      dispatchedAt: new Date(time).toISOString(),
      lateHours
    };
  }
  if (!['paid', 'pending'].includes(String(order.status || '').toLowerCase())) {
    return { state: 'unavailable', title: '', detail: '', dueAt: null, dispatchedAt: null };
  }
  const remainingHours = Math.ceil((dueAt - nowMs) / 3600000);
  return {
    state: remainingHours > 0 ? 'awaiting_dispatch' : 'dispatch_overdue',
    title: remainingHours > 0 ? 'Seller dispatch deadline' : 'Seller dispatch deadline passed',
    detail: remainingHours > 0
      ? remainingHours + ' hour(s) remain in the advertised handling window. This is not a carrier delivery estimate.'
      : Math.abs(remainingHours) + ' hour(s) past the advertised handling deadline; no dispatch event is recorded.',
    dueAt: new Date(dueAt).toISOString(),
    dispatchedAt: null,
    remainingHours: Math.abs(remainingHours)
  };
}

module.exports = { summarizeDispatchOutcome };
