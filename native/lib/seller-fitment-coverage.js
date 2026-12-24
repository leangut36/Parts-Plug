'use strict';

const SOLD_STATUSES = new Set(['sold', 'archived', 'deleted']);

function fitmentTags(value) {
  const raw = Array.isArray(value) ? value : String(value || '').split(/[;,|\n]+/);
  const seen = new Set();
  return raw.map(item => String(item || '').trim().replace(/\s+/g, ' '))
    .filter(Boolean)
    .map(label => ({ label, key: label.toLocaleLowerCase('en-US') }))
    .filter(item => {
      if (seen.has(item.key)) return false;
      seen.add(item.key);
      return true;
    });
}

function summarizeSellerFitmentCoverage(inventory) {
  const active = (Array.isArray(inventory) ? inventory : []).filter(item =>
    item && item.id && item.sold !== true && !SOLD_STATUSES.has(String(item.status || '').toLowerCase())
  );
  const counts = new Map();
  let taggedListings = 0;
  let universalListings = 0;
  for (const item of active) {
    const tags = fitmentTags(item.fitment ?? item.vehicle_fitment ?? item.compatible_vehicles);
    if (tags.length) taggedListings += 1;
    for (const tag of tags) {
      if (/^(universal|universal fit|all vehicles)$/i.test(tag.label)) {
        universalListings += 1;
        continue;
      }
      const current = counts.get(tag.key) || { label: tag.label, listings: 0 };
      current.listings += 1;
      counts.set(tag.key, current);
    }
  }
  const platforms = [...counts.values()].sort((a, b) => b.listings - a.listings || a.label.localeCompare(b.label));
  const untaggedListings = active.length - taggedListings;
  return {
    activeListings: active.length,
    taggedListings,
    untaggedListings,
    coveragePercent: active.length ? Math.round(taggedListings / active.length * 100) : 0,
    platformCount: platforms.length,
    universalListings,
    topPlatforms: platforms.slice(0, 5),
    recommendations: untaggedListings
      ? [{ key: 'missing-fitment', count: untaggedListings, label: 'Add vehicle fitment to listings' }]
      : []
  };
}

module.exports = { fitmentTags, summarizeSellerFitmentCoverage };
