'use strict';
const DEFAULT_HANDLING_DAYS = 3;
const DAY_MS = 86400000;
const HOUR_MS = 3600000;
const URGENT_WINDOW_MS = 24 * HOUR_MS;
function summarizeSellerDispatchQueue(orders, sellerId, now = Date.now(), handlingDays = DEFAULT_HANDLING_DAYS) {
  const empty = { count: 0, oldestOrderId: null, oldestAgeHours: null, orderIds: [], attentionCount: 0, oldestDueAt: null, oldestOverdueHours: null, overdueOrderIds: [], dueSoonOrderIds: [], onTrackCount: 0, items: [] };
  if (!Array.isArray(orders) || typeof sellerId !== 'string' || !sellerId.trim() || !Number.isFinite(now)) return empty;
  const slaDays = Number.isInteger(Number(handlingDays)) && Number(handlingDays) >= 1 && Number(handlingDays) <= 14 ? Number(handlingDays) : DEFAULT_HANDLING_DAYS;
  const uniqueOrders = new Map();
  for (const order of orders) {
    if (!order || order.seller_id !== sellerId || order.test_mode !== true || String(order.status || '').toLowerCase() !== 'paid' || typeof order.id !== 'string' || !order.id.trim()) continue;
    const createdAt = Date.parse(order.created_at);
    if (!Number.isFinite(createdAt) || createdAt > now) continue;
    const previous = uniqueOrders.get(order.id);
    if (previous === undefined || createdAt < previous.createdAt) uniqueOrders.set(order.id, { createdAt, promisedHandlingDays: order.promised_handling_days ?? order.promisedHandlingDays ?? null });
  }
  const pending = Array.from(uniqueOrders, ([id, value]) => ({ id, createdAt: value.createdAt, promisedHandlingDays: value.promisedHandlingDays }))
    .map(order => {
      const snapshot = Number(order.promisedHandlingDays);
      const days = Number.isInteger(snapshot) && snapshot >= 1 && snapshot <= 14 ? snapshot : slaDays;
      return { ...order, handlingDays: days, dueAt: order.createdAt + days * DAY_MS };
    })
    .map(order => {
      const remainingHours = Math.ceil((order.dueAt - now) / HOUR_MS);
      const state = remainingHours <= 0 ? 'overdue' : remainingHours <= 24 ? 'due_soon' : 'on_track';
      return { id: order.id, handlingDays: order.handlingDays, createdAt: new Date(order.createdAt).toISOString(), dueAt: new Date(order.dueAt).toISOString(), state, remainingHours: Math.abs(remainingHours) };
    })
    .sort((a, b) => ({ overdue: 0, due_soon: 1, on_track: 2 }[a.state] - { overdue: 0, due_soon: 1, on_track: 2 }[b.state]) || a.dueAt.localeCompare(b.dueAt) || a.id.localeCompare(b.id));
  const oldest = pending.reduce((result, item) => !result || item.createdAt < result.createdAt ? item : result, null);
  const overdue = pending.filter(item => item.state === 'overdue');
  const dueSoon = pending.filter(item => item.state === 'due_soon');
  return {
    count: pending.length, oldestOrderId: oldest?.id || null,
    oldestAgeHours: oldest ? Math.max(0, Math.floor((now - Date.parse(oldest.createdAt)) / HOUR_MS)) : null,
    orderIds: pending.map(item => item.id), attentionCount: overdue.length,
    oldestDueAt: oldest ? oldest.dueAt : null,
    oldestOverdueHours: oldest?.state === 'overdue' ? oldest.remainingHours : 0,
    overdueOrderIds: overdue.map(item => item.id), dueSoonOrderIds: dueSoon.map(item => item.id),
    onTrackCount: pending.length - overdue.length - dueSoon.length,
    items: pending
  };
}
module.exports = { DEFAULT_HANDLING_DAYS, summarizeSellerDispatchQueue };
