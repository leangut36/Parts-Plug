'use strict';

function sellerListingQuality(inventory) {
  const rows = Array.isArray(inventory) ? inventory.filter(item => item && !item.sold) : [];
  const checks = [
    { key: 'fitment', label: 'Add vehicle fitment', missing: item => !String(item.fitment || '').trim() },
    { key: 'brand', label: 'Add a brand or mark as unbranded', missing: item => !String(item.brand || '').trim() },
    { key: 'condition', label: 'Specify part condition', missing: item => !String(item.condition || '').trim() },
    { key: 'photo', label: 'Add a clear part photo', missing: item => !String(item.photo_path || '').trim() }
  ];
  const recommendations = checks.map(check => ({
    key: check.key,
    label: check.label,
    affected: rows.filter(check.missing).length
  })).filter(item => item.affected > 0);
  const totalOpportunities = recommendations.reduce((sum, item) => sum + item.affected, 0);
  return {
    activeListings: rows.length,
    recommendations,
    totalOpportunities,
    headline: totalOpportunities
      ? totalOpportunities + ' listing detail improvement(s) recommended'
      : rows.length ? 'Your active listings have the recommended details' : 'Publish a listing to see quality recommendations'
  };
}

module.exports = { sellerListingQuality };
