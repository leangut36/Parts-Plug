'use strict';

function rankSellerDirectory(sellers, reviewSummaries, options = {}) {
  const source = Array.isArray(sellers) ? sellers : [];
  const summaries = reviewSummaries && typeof reviewSummaries === 'object' ? reviewSummaries : {};
  const sort = options.sort === 'top_rated' ? 'top_rated' : 'name';
  const minReviews = Number.isInteger(options.minReviews) && options.minReviews >= 5 ? options.minReviews : 0;
  const eligible = source.filter(seller => {
    if (!seller || !String(seller.userId || '').trim()) return false;
    if (!minReviews) return true;
    const count = Number(summaries[seller.userId]?.reviewCount);
    return Number.isInteger(count) && count >= minReviews;
  });
  return eligible.slice().sort((a, b) => {
    if (sort === 'top_rated') {
      const ar = summaries[a.userId] || {};
      const br = summaries[b.userId] || {};
      const average = (Number(br.averageRating) || 0) - (Number(ar.averageRating) || 0);
      if (average) return average;
      const count = (Number(br.reviewCount) || 0) - (Number(ar.reviewCount) || 0);
      if (count) return count;
    }
    return String(a.displayName || '').localeCompare(String(b.displayName || ''), undefined, { sensitivity: 'base' }) ||
      String(a.userId).localeCompare(String(b.userId));
  });
}

module.exports = { rankSellerDirectory };
