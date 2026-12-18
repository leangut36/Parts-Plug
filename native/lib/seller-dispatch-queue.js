'use strict';

const ATTENTION_AFTER_HOURS = 24;

function summarizeSellerDispatchQueue(orders, sellerId, now = Date.now()) {
  const empty = { count: 0, oldestOrderId: null, oldestAgeHours: null, orderIds: [], attentionCount: 0 };
  if (!Array.isArray(orders) || typeof sellerId !== 'string' || !sellerId.trim() || !Number.isFinite(now)) return empty;
  const pending = orders
    .filter(order => order && order.seller_id === sellerId && order.test_mode === true &&
      String(order.status || '').toLowerCase() === 'paid' &&
      typeof order.id === 'string' && order.id.trim())
    .map(order => ({ id: order.id, createdAt: Date.parse(order.created_at) }))
    .filter(order => Number.isFinite(order.createdAt))
    .sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id));
  const oldest = pending[0];
  const ageHours = item => Math.max(0, Math.floor((now - item.createdAt) / 3600000));
  return {
    count: pending.length,
    oldestOrderId: oldest ? oldest.id : null,
    oldestAgeHours: oldest ? ageHours(oldest) : null,
    orderIds: pending.map(order => order.id),
    attentionCount: pending.filter(item => ageHours(item) >= ATTENTION_AFTER_HOURS).length
  };
}

module.exports = { ATTENTION_AFTER_HOURS, summarizeSellerDispatchQueue };
