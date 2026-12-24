'use strict';

function normalizeVehicleFitment(value) {
  return String(value ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

// A match means seller-entered text mentions the vehicle; it is not OEM verification.
function filterStorefrontByFitment(rows, vehicleQuery) {
  const source = Array.isArray(rows) ? rows : [];
  const terms = normalizeVehicleFitment(vehicleQuery).split(/\s+/).filter(Boolean);
  if (!terms.length) return source.slice();
  return source.filter(row => {
    if (!row || typeof row !== 'object' || typeof row.fitment !== 'string') return false;
    const fitment = normalizeVehicleFitment(row.fitment);
    return !!fitment && terms.every(term => fitment.includes(term));
  });
}

module.exports = { normalizeVehicleFitment, filterStorefrontByFitment };
