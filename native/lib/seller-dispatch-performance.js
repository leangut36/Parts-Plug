'use strict';
const DAY_MS = 86400000;
function summarizeSellerDispatchPerformance(orders, events, sellerId, now = Date.now(), handlingDays = 3) {
  const empty = { sampleSize: 0, onTimeCount: 0, lateCount: 0, onTimeRate: null, averageDispatchHours: null };
  if (!Array.isArray(orders) || !Array.isArray(events) || typeof sellerId !== 'string' || !sellerId.trim() || !Number.isFinite(now)) return empty;
  const days = Number.isInteger(Number(handlingDays)) && Number(handlingDays) >= 1 && Number(handlingDays) <= 14 ? Number(handlingDays) : 3;
  const unique = new Map();
  for (const order of orders) {
    if (!order || order.seller_id !== sellerId || order.test_mode !== true || typeof order.id !== 'string' || !order.id) continue;
    const created = Date.parse(order.created_at);
    if (!Number.isFinite(created) || created > now || ['cancelled', 'refunded'].includes(String(order.status || '').toLowerCase())) continue;
    if (!unique.has(order.id) || created < unique.get(order.id)) unique.set(order.id, created);
  }
  const durations = [];
  for (const [orderId, created] of unique) {
    const dispatches = events.filter(event => event && event.order_id === orderId && ['tracking_added', 'shipped'].includes(String(event.event_type || '').toLowerCase()))
      .map(event => Date.parse(event.created_at)).filter(time => Number.isFinite(time) && time >= created && time <= now).sort((a,b)=>a-b);
    if (dispatches.length) durations.push(dispatches[0] - created);
  }
  if (!durations.length) return empty;
  const limit = days * DAY_MS;
  const onTimeCount = durations.filter(ms => ms <= limit).length;
  return { sampleSize: durations.length, onTimeCount, lateCount: durations.length - onTimeCount,
    onTimeRate: Math.round(onTimeCount / durations.length * 100),
    averageDispatchHours: Math.round(durations.reduce((sum, ms) => sum + ms, 0) / durations.length / 360000) / 10 };
}
module.exports = { summarizeSellerDispatchPerformance };
