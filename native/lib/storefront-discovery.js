'use strict';

function storefrontCategories(listings) {
  return [...new Set((Array.isArray(listings) ? listings : [])
    .filter(row => row && !row.sold)
    .map(row => String(row.category || '').trim())
    .filter(Boolean))].sort((a, b) => a.localeCompare(b));
}

function discoverStorefrontListings(listings, options = {}) {
  const rows = (Array.isArray(listings) ? listings : []).filter(row => row && !row.sold && String(row.title || '').trim().length >= 3);
  const category = String(options.category || 'all').trim();
  const sort = ['newest', 'price_low', 'price_high'].includes(options.sort) ? options.sort : 'newest';
  const filtered = category === 'all' ? rows : rows.filter(row => String(row.category || '').trim() === category);
  return filtered.sort((a, b) => {
    if (sort === 'price_low' || sort === 'price_high') {
      const ap = Number(a.price), bp = Number(b.price);
      const av = Number.isFinite(ap) && ap > 0 ? ap : Number.POSITIVE_INFINITY;
      const bv = Number.isFinite(bp) && bp > 0 ? bp : Number.POSITIVE_INFINITY;
      if (av !== bv) return sort === 'price_low' ? av - bv : bv - av;
    }
    const at = Date.parse(a.created_at || '') || 0;
    const bt = Date.parse(b.created_at || '') || 0;
    return bt - at || String(a.id || '').localeCompare(String(b.id || ''));
  });
}

module.exports = { storefrontCategories, discoverStorefrontListings };
