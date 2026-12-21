'use strict';

const { normalizeOrderReview } = require('./order-reviews');

function summarizeSellerReviews(rows, limit = 5) {
  const source = Array.isArray(rows) ? rows : [];
  const safeLimit = Number.isInteger(limit) ? Math.max(0, Math.min(limit, 20)) : 5;
  const byOrder = new Map();
  for (const row of source) {
    const review = normalizeOrderReview(row);
    if (!review) continue;
    const prior = byOrder.get(review.orderId);
    const time = Date.parse(review.createdAt || '');
    const priorTime = Date.parse(prior?.createdAt || '');
    if (!prior || (Number.isFinite(time) && (!Number.isFinite(priorTime) || time > priorTime))) {
      byOrder.set(review.orderId, review);
    }
  }
  const reviews = [...byOrder.values()].sort((a, b) => {
    const delta = Date.parse(b.createdAt || '') - Date.parse(a.createdAt || '');
    return (Number.isFinite(delta) ? delta : 0) || a.orderId.localeCompare(b.orderId);
  });
  const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  let total = 0;
  for (const review of reviews) {
    distribution[review.rating] += 1;
    total += review.rating;
  }
  return {
    count: reviews.length,
    average: reviews.length ? Math.round((total / reviews.length) * 100) / 100 : null,
    distribution,
    recent: reviews.slice(0, safeLimit)
  };
}

module.exports = { summarizeSellerReviews };
