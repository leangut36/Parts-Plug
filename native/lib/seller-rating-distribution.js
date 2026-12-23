function indexSellerRatingDistribution(rows) {
  const result = {};
  for (const row of Array.isArray(rows) ? rows : []) {
    const sellerId = String(row?.seller_id || '').trim();
    const rating = Number(row?.rating);
    const count = Number(row?.review_count);
    if (!sellerId || !Number.isInteger(rating) || rating < 1 || rating > 5 || !Number.isInteger(count) || count < 1) continue;
    if (!result[sellerId]) result[sellerId] = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    result[sellerId][rating] += count;
  }
  return result;
}
module.exports = { indexSellerRatingDistribution };
