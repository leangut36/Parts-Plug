'use strict';
const DAY_MS = 86400000;
const DEFAULT_HANDLING_DAYS = 3;
function validDays(value, fallback) {
  const n = Number(value);
  return Number.isInteger(n) && n >= 1 && n <= 14 ? n : fallback;
}
function summarizeSellerDispatchPerformance(orders, events, sellerId, now = Date.now(), handlingDays = DEFAULT_HANDLING_DAYS) {
  const empty = { sampleSize: 0, onTimeCount: 0, lateCount: 0, onTimeRate: null, averageDispatchHours: null, pendingCount: 0, overduePendingCount: 0, pendingOrderIds: [] };
  if (!Array.isArray(orders) || !Array.isArray(events) || typeof sellerId !== 'string' || !sellerId.trim() || !Number.isFinite(now)) return empty;
  const fallbackDays = validDays(handlingDays, DEFAULT_HANDLING_DAYS);
  const unique = new Map();
  for (const order of orders) {
    if (!order || order.seller_id !== sellerId || order.test_mode !== true || typeof order.id !== 'string' || !order.id) continue;
    const created = Date.parse(order.created_at);
    if (!Number.isFinite(created) || created > now || ['cancelled', 'refunded'].includes(String(order.status || '').toLowerCase())) continue;
    const previous = unique.get(order.id);
    if (!previous || created < previous.created) unique.set(order.id, {
      created, status: String(order.status || '').toLowerCase(),
      handlingDays: validDays(order.promised_handling_days ?? order.promisedHandlingDays, fallbackDays)
    });
  }
  const durations = [], pending = [];
  for (const [orderId, record] of unique) {
    const dispatches = events.filter(e => e && e.order_id === orderId && ['tracking_added', 'shipped'].includes(String(e.event_type || '').toLowerCase()))
      .map(e => Date.parse(e.created_at)).filter(t => Number.isFinite(t) && t >= record.created && t <= now).sort((a,b) => a-b);
    const limit = record.handlingDays * DAY_MS;
    if (dispatches.length) durations.push({ elapsed: dispatches[0] - record.created, limit });
    else if (record.status === 'paid') pending.push({ id: orderId, overdue: now >= record.created + limit });
  }
  const onTimeCount = durations.filter(item => item.elapsed <= item.limit).length;
  return {
    sampleSize: durations.length, onTimeCount, lateCount: durations.length - onTimeCount,
    onTimeRate: durations.length ? Math.round(onTimeCount / durations.length * 100) : null,
    averageDispatchHours: durations.length ? Math.round(durations.reduce((sum, item) => sum + item.elapsed, 0) / durations.length / 360000) / 10 : null,
    pendingCount: pending.length, overduePendingCount: pending.filter(item => item.overdue).length,
    pendingOrderIds: pending.sort((a,b) => Number(b.overdue)-Number(a.overdue) || a.id.localeCompare(b.id)).map(item => item.id)
  };
}
module.exports = { summarizeSellerDispatchPerformance };
