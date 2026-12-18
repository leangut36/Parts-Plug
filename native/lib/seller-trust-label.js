'use strict';

function sellerTrustLabel(summary) {
  const count = Number(summary?.reviewCount);
  const average = Number(summary?.averageRating);
  if (!Number.isInteger(count) || count < 1 || !Number.isFinite(average) || average < 1 || average > 5) return null;

  const confidence = count >= 20 ? 'Established feedback' : count >= 5 ? 'Growing feedback' : 'Early feedback';
  const sentiment = count < 5
    ? (average >= 4.5 ? 'Promising early feedback' : average >= 3 ? 'Mixed early feedback' : 'Limited negative feedback')
    : (average >= 4.5 ? 'Highly rated' : average >= 4 ? 'Well rated' : average >= 3 ? 'Mixed feedback' : 'Needs attention');

  return { confidence, sentiment, reviewCount: count, averageRating: Math.round(average * 100) / 100 };
}

module.exports = { sellerTrustLabel };
