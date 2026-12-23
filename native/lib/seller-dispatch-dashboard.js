'use strict';
const { summarizeSellerDispatchQueue } = require('./seller-dispatch-queue');
const { summarizeSellerDispatchPerformance } = require('./seller-dispatch-performance');
function sellerDispatchDashboard(orders, events, sellerId, now = Date.now(), handlingDays = 3) {
  const queue = summarizeSellerDispatchQueue(orders, sellerId, now, handlingDays);
  const performance = summarizeSellerDispatchPerformance(orders, events, sellerId, now, handlingDays);
  return {
    ...queue, performance, hasSample: performance.sampleSize > 0,
    headline: queue.attentionCount > 0
      ? `${queue.attentionCount} paid test order(s) are past the dispatch target`
      : queue.dueSoonOrderIds.length > 0
        ? `${queue.dueSoonOrderIds.length} order(s) need dispatch within 24 hours`
        : queue.count > 0 ? 'All paid test orders are within their dispatch target' : 'No paid test orders awaiting dispatch'
  };
}
module.exports = { sellerDispatchDashboard };
