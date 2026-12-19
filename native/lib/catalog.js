'use strict';

const { filterListingsByFitmentConfidence } = require('./fitment-explainer');

function normalizeListing(row) {
  if (!row || typeof row.id !== 'string' || typeof row.user_id !== 'string') return null;
  const title = String(row.title || '').trim();
  if (!title) return null;
  const price = Number(row.price);
  return {
    id: row.id, sellerId: row.user_id, title,
    brand: String(row.brand || '').trim(),
    category: String(row.category || '').trim(),
    fitment: String(row.fitment || '').trim(),
    condition: String(row.condition || '').trim(),
    description: String(row.description || '').trim(),
    price: Number.isFinite(price) && price >= 0 ? price : null,
    sold: row.sold === true,
    photoPath: typeof row.photo_path === 'string' ? row.photo_path : null,
    createdAt: row.created_at || null
  };
}

/**
 * Search inventory and optionally constrain it to a garage vehicle.
 * Vehicle filtering is conservative by default: seller-declared year/make/model
 * matches with unconfirmed trim/engine are excluded unless includePartial is true.
 * Returned vehicle-filtered rows carry fitmentConfidence and fitmentLabel.
 */
function searchListings(rows, query, includeSold = false, options = {}) {
  const q = String(query || '').trim().toLocaleLowerCase();
  let results = (Array.isArray(rows) ? rows : []).map(normalizeListing).filter(Boolean)
    .filter(item => includeSold || !item.sold)
    .filter(item => !q || [item.title,item.brand,item.category,item.fitment,item.condition,item.description].join(' ').toLocaleLowerCase().includes(q))
    .sort((a,b) => (Date.parse(b.createdAt || '') || 0) - (Date.parse(a.createdAt || '') || 0));

  if (options && options.vehicle) {
    results = filterListingsByFitmentConfidence(results, options.vehicle, {
      includePartial: options.includePartial === true
    }).map(result => ({
      ...result.listing,
      fitmentConfidence: result.confidence,
      fitmentLabel: result.label
    }));
  }
  return results;
}
module.exports = { normalizeListing, searchListings };
