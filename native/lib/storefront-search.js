'use strict';

function normalizeStorefrontSearch(value) {
  return String(value ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function searchStorefrontListings(rows, query) {
  const source = Array.isArray(rows) ? rows : [];
  const terms = normalizeStorefrontSearch(query).split(/\s+/).filter(Boolean);
  if (!terms.length) return source.slice();

  return source.filter(row => {
    if (!row || typeof row !== 'object') return false;
    const searchable = normalizeStorefrontSearch([
      row.title, row.brand, row.category, row.fitment, row.condition
    ].filter(value => typeof value === 'string').join(' '));
    return terms.every(term => searchable.includes(term));
  });
}

module.exports = { normalizeStorefrontSearch, searchStorefrontListings };
