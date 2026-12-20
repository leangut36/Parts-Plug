'use strict';

function indexSellerFollowerCounts(rows) {
  const counts = {};
  for (const row of Array.isArray(rows) ? rows : []) {
    const sellerId = typeof row?.seller_id === 'string' ? row.seller_id.trim() : '';
    if (!sellerId) continue;
    const value = Number(row.follower_count);
    if (!Number.isSafeInteger(value) || value < 0) continue;
    counts[sellerId] = value;
  }
  return counts;
}

function sellerFollowerCount(counts, sellerId) {
  if (!counts || typeof counts !== 'object' || typeof sellerId !== 'string') return 0;
  const value = counts[sellerId];
  return Number.isSafeInteger(value) && value >= 0 ? value : 0;
}

function adjustSellerFollowerCount(counts, sellerId, delta) {
  if (typeof sellerId !== 'string' || !sellerId.trim() || !Number.isInteger(delta) || Math.abs(delta) !== 1) {
    return counts && typeof counts === 'object' ? { ...counts } : {};
  }
  const current = sellerFollowerCount(counts, sellerId);
  return { ...(counts && typeof counts === 'object' ? counts : {}), [sellerId]: Math.max(0, current + delta) };
}

module.exports = { indexSellerFollowerCounts, sellerFollowerCount, adjustSellerFollowerCount };
