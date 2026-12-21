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

// Review aggregates are optional enrichment: a failed summary query must not
// make otherwise-public seller storefronts disappear from the directory.
function sellerReviewSummaryResult(rows, error) {
  if (error) return { summaries: {}, unavailable: true };
  return { summaries: indexSellerReviewSummaries(rows), unavailable: false };
}

module.exports = { indexSellerReviewSummaries, sellerReviewSummaryResult };
