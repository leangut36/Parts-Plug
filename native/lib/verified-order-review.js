'use strict';

function verifiedOrderReviewLabel(review, order) {
  if (!review || !order || !review.orderId || review.orderId !== order.id) return 'Unverified review';
  if (order.testMode !== true || order.status !== 'delivered') return 'Unverified review';
  return 'Verified test purchase';
}

module.exports = { verifiedOrderReviewLabel };
