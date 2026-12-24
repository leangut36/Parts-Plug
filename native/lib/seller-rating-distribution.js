'use strict';

function indexSellerRatingDistribution(rows) {
  const result = {};
  for (const row of Array.isArray(rows) ? rows : []) {
    const sellerId = String(row?.seller_id || '').trim();
    const rating = Number(row?.rating);
    const count = Number(row?.review_count);
    if (!sellerId || !Number.isInteger(rating) || rating < 1 || rating > 5 ||
        !Number.isSafeInteger(count) || count < 1) continue;
    const existing = result[sellerId]?.[rating] || 0;
    // Never let duplicate or malformed RPC buckets overflow JavaScript's
    // exact-integer range and silently distort public seller rating bars.
    if (!Number.isSafeInteger(existing + count)) continue;
    if (!result[sellerId]) result[sellerId] = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    result[sellerId][rating] = existing + count;
  }
  return result;
}
module.exports = { indexSellerRatingDistribution };
