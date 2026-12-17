function indexSellerReviewSummaries(rows) {
  const result = {};
  for (const row of Array.isArray(rows) ? rows : []) {
    const sellerId = String(row?.seller_id || '').trim();
    const count = Number(row?.review_count);
    const average = Number(row?.average_rating);
    if (!sellerId || !Number.isInteger(count) || count < 1 || !Number.isFinite(average) || average < 1 || average > 5) continue;
    result[sellerId] = { reviewCount: count, averageRating: Math.round(average * 100) / 100 };
  }
  return result;
}

module.exports = { indexSellerReviewSummaries };
