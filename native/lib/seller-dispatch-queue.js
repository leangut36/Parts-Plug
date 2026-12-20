'use strict';
const DEFAULT_HANDLING_DAYS = 3;
const DAY_MS = 86400000;
const URGENT_WINDOW_MS = 24 * 3600000;
function summarizeSellerDispatchQueue(orders, sellerId, now = Date.now(), handlingDays = DEFAULT_HANDLING_DAYS) {
  const empty = { count: 0, oldestOrderId: null, oldestAgeHours: null, orderIds: [], attentionCount: 0, oldestDueAt: null, oldestOverdueHours: null, overdueOrderIds: [], dueSoonOrderIds: [], onTrackCount: 0 };
  if (!Array.isArray(orders) || typeof sellerId !== 'string' || !sellerId.trim() || !Number.isFinite(now)) return empty;
  const slaDays = Number.isInteger(Number(handlingDays)) && Number(handlingDays) >= 1 && Number(handlingDays) <= 14 ? Number(handlingDays) : DEFAULT_HANDLING_DAYS;
  const pending = orders.filter(order => order && order.seller_id === sellerId && order.test_mode === true && String(order.status || '').toLowerCase() === 'paid' && typeof order.id === 'string' && order.id.trim())
    .map(order => ({ id: order.id, createdAt: Date.parse(order.created_at) }))
    .filter(order => Number.isFinite(order.createdAt) && order.createdAt <= now)
    .map(order => ({ ...order, dueAt: order.createdAt + slaDays * DAY_MS }))
    .sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id));
  const oldest = pending[0];
  const overdue = pending.filter(item => now >= item.dueAt);
  const dueSoon = pending.filter(item => item.dueAt > now && item.dueAt - now <= URGENT_WINDOW_MS);
  const prioritized = [...overdue, ...dueSoon, ...pending.filter(item => item.dueAt - now > URGENT_WINDOW_MS)];
  return {
    count: pending.length, oldestOrderId: oldest?.id || null,
    oldestAgeHours: oldest ? Math.max(0, Math.floor((now - oldest.createdAt) / 3600000)) : null,
    orderIds: prioritized.map(item => item.id), attentionCount: overdue.length,
    oldestDueAt: oldest ? new Date(oldest.dueAt).toISOString() : null,
    oldestOverdueHours: oldest && now >= oldest.dueAt ? Math.floor((now - oldest.dueAt) / 3600000) : 0,
    overdueOrderIds: overdue.map(item => item.id), dueSoonOrderIds: dueSoon.map(item => item.id),
    onTrackCount: pending.length - overdue.length - dueSoon.length
  };
}
module.exports = { DEFAULT_HANDLING_DAYS, summarizeSellerDispatchQueue };
