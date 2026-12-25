'use strict';

const { orderDispatchPromise } = require('./order-dispatch-promise');

// Buyer-facing dispatch status combines the seller's advertised handling window
// with the first persisted dispatch event. It never treats carrier scans as proof.
function buyerDispatchStatus(order, sellerHandlingDays, events = [], nowMs = Date.now()) {
  // Preserve the advertised promise after shipment so buyers can still see whether dispatch met it.
  const status = String(order?.status || '').toLowerCase();
  if (!['paid', 'shipped', 'delivered'].includes(status)) {
    return { state: 'unavailable', dueAt: null, dispatchedAt: null, latenessHours: null };
  }
  const promisedDays = order.promisedHandlingDays ?? order.promised_handling_days ?? sellerHandlingDays;
  const promise = orderDispatchPromise({ ...order, status: 'paid' }, promisedDays, nowMs);
  if (promise.state === 'unavailable') {
    return { state: 'unavailable', dueAt: null, dispatchedAt: null, latenessHours: null };
  }
  const dispatches = (Array.isArray(events) ? events : [])
    .filter(event => event && event.order_id === order.id &&
      ['shipped', 'tracking_added'].includes(String(event.event_type || '').toLowerCase()))
    .map(event => ({ event, time: Date.parse(event.created_at) }))
    .filter(item => Number.isFinite(item.time) && item.time <= nowMs)
    .sort((a, b) => a.time - b.time || String(a.event.id || '').localeCompare(String(b.event.id || '')));
  if (!dispatches.length) {
    return {
      state: promise.state,
      dueAt: promise.dueAt,
      remainingHours: promise.remainingHours,
      dispatchedAt: null,
      latenessHours: null
    };
  }
  const first = dispatches[0];
  const due = Date.parse(promise.dueAt);
  const latenessHours = Math.max(0, Math.ceil((first.time - due) / 3600000));
  return {
    state: latenessHours > 0 ? 'dispatched_late' : 'dispatched_on_time',
    dueAt: promise.dueAt,
    remainingHours: null,
    dispatchedAt: new Date(first.time).toISOString(),
    latenessHours
  };
}

module.exports = { buyerDispatchStatus };
