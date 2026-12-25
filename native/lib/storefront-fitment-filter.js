'use strict';

function normalizeVehicleFitment(value) {
  return String(value ?? '')
    .normalize('NFKD')
    .replace(/[\\u0300-\\u036f]/g, '')
    .toLocaleLowerCase()
    .replace(/[^\\p{L}\\p{N}]+/gu, ' ')
    .trim();
}

// Seller-entered text is discovery metadata, not OEM-confirmed compatibility.
function vehicleFitmentTokens(value) {
  return normalizeVehicleFitment(value).split(/\\s+/).filter(Boolean);
}

function filterStorefrontByFitment(rows, vehicleQuery) {
  const source = Array.isArray(rows) ? rows : [];
  const terms = vehicleFitmentTokens(vehicleQuery);
  if (!terms.length) return source.slice();
  return source.filter(row => {
    if (!row || typeof row !== 'object' || typeof row.fitment !== 'string') return false;
    const fitmentTokens = new Set(vehicleFitmentTokens(row.fitment));
    return terms.every(term => fitmentTokens.has(term));
  });
}

module.exports = { normalizeVehicleFitment, vehicleFitmentTokens, filterStorefrontByFitment };
