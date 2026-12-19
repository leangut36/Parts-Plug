'use strict';

const DEFAULT_HANDLING_DAYS = 3;

function summarizeSellerDispatchQueue(orders, sellerId, now = Date.now(), handlingDays = DEFAULT_HANDLING_DAYS) {
  const empty = { count: 0, oldestOrderId: null, oldestAgeHours: null, orderIds: [], attentionCount: 0, oldestDueAt: null, oldestOverdueHours: null };
  if (!Array.isArray(orders) || typeof sellerId !== 'string' || !sellerId.trim() || !Number.isFinite(now)) return empty;
  const slaDays = Number.isInteger(Number(handlingDays)) && Number(handlingDays) >= 1 && Number(handlingDays) <= 14
    ? Number(handlingDays) : DEFAULT_HANDLING_DAYS;
  const pending = orders
    .filter(order => order && order.seller_id === sellerId && order.test_mode === true &&
      String(order.status || '').toLowerCase() === 'paid' &&
      typeof order.id === 'string' && order.id.trim())
    .map(order => ({ id: order.id, createdAt: Date.parse(order.created_at) }))
    .filter(order => Number.isFinite(order.createdAt) && order.createdAt <= now)
    .sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id));
  const oldest = pending[0];
  const ageHours = item => Math.max(0, Math.floor((now - item.createdAt) / 3600000));
  const dueAt = item => item.createdAt + slaDays * 86400000;
  const overdueHours = item => Math.max(0, Math.floor((now - dueAt(item)) / 3600000));
  return {
    count: pending.length,
    oldestOrderId: oldest ? oldest.id : null,
    oldestAgeHours: oldest ? ageHours(oldest) : null,
    orderIds: pending.map(order => order.id),
    attentionCount: pending.filter(item => now >= dueAt(item)).length,
    oldestDueAt: oldest ? new Date(dueAt(oldest)).toISOString() : null,
    oldestOverdueHours: oldest && now >= dueAt(oldest) ? overdueHours(oldest) : 0
  };
}

module.exports = { DEFAULT_HANDLING_DAYS, summarizeSellerDispatchQueue };
