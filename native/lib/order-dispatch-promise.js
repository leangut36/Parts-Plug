'use strict';

const DAY_MS = 24 * 60 * 60 * 1000;

function orderDispatchPromise(order, sellerHandlingDays, now = Date.now()) {
  if (!order || typeof order.id !== 'string' || !order.id || order.testMode !== true ||
      String(order.status || '').toLowerCase() !== 'paid' || !Number.isFinite(now)) {
    return { state: 'unavailable', dueAt: null, remainingHours: null };
  }
  const createdAt = Date.parse(order.createdAt);
  const days = Number(sellerHandlingDays);
  if (!Number.isFinite(createdAt) || !Number.isInteger(days) || days < 1 || days > 14 || createdAt > now) {
    return { state: 'unavailable', dueAt: null, remainingHours: null };
  }
  const dueAt = createdAt + days * DAY_MS;
  const remainingHours = Math.ceil((dueAt - now) / 3600000);
  return {
    state: remainingHours > 0 ? 'within_window' : 'dispatch_overdue',
    dueAt: new Date(dueAt).toISOString(),
    remainingHours: Math.abs(remainingHours)
  };
}

module.exports = { orderDispatchPromise };
