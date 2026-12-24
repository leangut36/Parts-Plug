'use strict';

const OPEN = new Set(['open', 'reviewing']);
const CLOSED = new Set(['resolved', 'declined']);

function timestamp(value) {
  if (typeof value !== 'string' || !value.trim()) return null;
  const n = Date.parse(value);
  return Number.isFinite(n) ? n : null;
}

function summarizeSellerDisputePerformance(disputes, sellerOrderIds, now = Date.now()) {
  const ids = new Set(Array.isArray(sellerOrderIds) ? sellerOrderIds.filter(x => typeof x === 'string' && x) : []);
  const rows = Array.isArray(disputes) ? disputes : [];
  const relevant = rows.filter(row => row && typeof row === 'object' && ids.has(row.order_id || row.orderId));
  const open = relevant.filter(row => OPEN.has(String(row.status || '').trim().toLowerCase()));
  const closed = relevant.filter(row => CLOSED.has(String(row.status || '').trim().toLowerCase()));
  const responded = open.filter(row => {
    const opened = timestamp(row.created_at || row.createdAt);
    const reply = timestamp(row.seller_responded_at || row.sellerRespondedAt);
    return opened !== null && reply !== null && reply >= opened && reply <= now;
  });
  const awaiting = open.length - responded.length;
  const hours = responded.map(row => {
    const opened = timestamp(row.created_at || row.createdAt);
    const reply = timestamp(row.seller_responded_at || row.sellerRespondedAt);
    return (reply - opened) / 3600000;
  });
  const average = hours.length ? Math.round(hours.reduce((sum, value) => sum + value, 0) / hours.length * 10) / 10 : null;
  const responseSample = responded.length + awaiting;
  return {
    sampleSize: open.length,
    respondedCount: responded.length,
    awaitingCount: awaiting,
    closedCount: closed.length,
    responseRate: responseSample ? Math.round(responded.length / responseSample * 100) : null,
    averageResponseHours: average,
    hasSample: open.length > 0,
    scope: 'test_orders_only'
  };
}

module.exports = { summarizeSellerDisputePerformance };
