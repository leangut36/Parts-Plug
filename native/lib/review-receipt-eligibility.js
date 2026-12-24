'use strict';
const { deliveryVerification } = require('./delivery-verification');

// Require an authenticated buyer receipt after the latest recorded delivery.
// Seller/system delivery status alone must never unlock a verified review.
function reviewReceiptEligibility(order, events = [], viewerId, nowMs = Date.now()) {
  if (!order || (order.testMode !== true && order.test_mode !== true)) {
    return { eligible: false, reason: 'Reviews are available only for test-mode orders.' };
  }
  const buyerId = order.buyerId || order.buyer_id;
  if (!viewerId || viewerId !== buyerId) return { eligible: false, reason: 'Only the buyer can review this order.' };
  if (String(order.status || '').toLowerCase() !== 'delivered') return { eligible: false, reason: 'A review is available after delivery.' };
  const receipt = deliveryVerification(order, events, nowMs);
  if (receipt?.buyerConfirmed !== true) {
    return { eligible: false, reason: 'Confirm that you received the package before submitting a verified purchase review.' };
  }
  return { eligible: true, reason: null, confirmedAt: receipt.confirmedAt || null };
}
module.exports = { reviewReceiptEligibility };
