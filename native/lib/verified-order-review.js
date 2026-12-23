'use strict';

const { deliveryVerification } = require('./delivery-verification');

// A verified label requires a delivered test order AND a receipt event authored
// by that order's buyer. Seller/system delivery status alone is insufficient.
function verifiedOrderReviewLabel(review, order, events = []) {
  if (!review || !order || !review.orderId || review.orderId !== order.id) return 'Unverified review';
  if (order.testMode !== true || order.status !== 'delivered') return 'Unverified review';
  const receipt = deliveryVerification(order, events);
  return receipt?.buyerConfirmed === true ? 'Verified test purchase' : 'Unverified review';
}

module.exports = { verifiedOrderReviewLabel };
