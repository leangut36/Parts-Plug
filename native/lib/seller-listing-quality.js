'use strict';

const CHECKS = [
  { key: 'fitment', label: 'Add vehicle fitment', missing: item => !String(item.fitment || '').trim() },
  { key: 'brand', label: 'Add a brand or mark as unbranded', missing: item => !String(item.brand || '').trim() },
  { key: 'condition', label: 'Specify part condition', missing: item => !String(item.condition || '').trim() },
  { key: 'photo', label: 'Add a clear part photo', missing: item => !String(item.photo_path || '').trim() }
];

function sellerListingQuality(inventory) {
  const rows = Array.isArray(inventory) ? inventory.filter(item => item && !item.sold) : [];
  const listingScores = rows.map((item, index) => {
    const missing = CHECKS.filter(check => check.missing(item));
    return {
      id: item.id == null ? `listing-${index}` : String(item.id),
      title: String(item.title || 'Untitled listing'),
      score: Math.round(((CHECKS.length - missing.length) / CHECKS.length) * 100),
      missing: missing.map(check => check.key),
      nextAction: missing[0]?.label || 'Ready for buyers'
    };
  });
  const recommendations = CHECKS.map(check => ({
    key: check.key,
    label: check.label,
    affected: rows.filter(check.missing).length
  })).filter(item => item.affected > 0);
  const totalOpportunities = recommendations.reduce((sum, item) => sum + item.affected, 0);
  const completeListings = listingScores.filter(item => item.score === 100).length;
  const completionPercent = rows.length
    ? Math.round(listingScores.reduce((sum, item) => sum + item.score, 0) / rows.length)
    : 0;
  return {
    activeListings: rows.length,
    recommendations,
    totalOpportunities,
    listingScores,
    completeListings,
    needsWorkListings: rows.length - completeListings,
    completionPercent,
    headline: totalOpportunities
      ? `${completionPercent}% average listing completeness · ${totalOpportunities} detail improvement(s) recommended`
      : rows.length ? 'Your active listings have the recommended details' : 'Publish a listing to see quality recommendations'
  };
}

module.exports = { sellerListingQuality };
