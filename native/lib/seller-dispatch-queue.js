'use strict';

function summarizeSellerDispatchQueue(orders, sellerId, now = Date.now()) {
  if (!Array.isArray(orders) || typeof sellerId !== 'string' || !sellerId.trim()) {
    return { count: 0, oldestOrderId: null, oldestAgeHours: null, orderIds: [] };
  }
  const pending = orders
    .filter(order => order && order.seller_id === sellerId && order.test_mode === true &&
      String(order.status || '').toLowerCase() === 'paid' &&
      typeof order.id === 'string' && order.id.trim())
    .map(order => ({ id: order.id, createdAt: Date.parse(order.created_at) }))
    .filter(order => Number.isFinite(order.createdAt))
    .sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id));
  const oldest = pending[0];
  return {
    count: pending.length,
    oldestOrderId: oldest ? oldest.id : null,
    oldestAgeHours: oldest ? Math.max(0, Math.floor((now - oldest.createdAt) / 3600000)) : null,
    orderIds: pending.map(order => order.id)
  };
}

module.exports = { summarizeSellerDispatchQueue };
