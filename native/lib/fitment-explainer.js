'use strict';

const { normalizeFitmentText, fitmentIncludesYear } = require('./garage');

function declaredValues(raw, field) {
  const match = String(raw || '').match(new RegExp('(?:^|[;,\\n])\\s*' + field + '\\s*:\\s*([^;,\\n]+)', 'i'));
  if (!match) return [];
  return match[1].split(/\s+(?:or)\s+|\s*\/\s*|\s*\|\s*/i)
    .map(value => normalizeFitmentText(value))
    .filter(Boolean);
}

function variantMatches(declared, requested) {
  if (!declared.length) return true;
  if (!requested) return false;
  const normalized = normalizeFitmentText(requested);
  return declared.includes(normalized);
}

function vehicleFitmentExplanation(listing, vehicle) {
  if (!vehicle || !Number.isInteger(Number(vehicle.year)) || !vehicle.make || !vehicle.model) {
    return { compatible: false, reason: 'vehicle_incomplete', label: 'Complete your vehicle details' };
  }
  const year = Number(vehicle.year);
  if (year < 1900 || year > new Date().getFullYear() + 2) {
    return { compatible: false, reason: 'invalid_vehicle_year', label: 'Check the vehicle model year' };
  }
  const raw = String(listing?.fitment || '').trim();
  if (!raw) return { compatible: false, reason: 'fitment_missing', label: 'Seller has not specified fitment' };
  const reversedRange = raw.match(/\\b(19\\d{2}|20\\d{2})\\s*(?:-|–|to|through)\\s*(19\\d{2}|20\\d{2})\\b/i);
  if (reversedRange && Number(reversedRange[1]) > Number(reversedRange[2])) {
    return { compatible: false, reason: 'invalid_fitment_range', label: 'Seller fitment year range runs backwards' };
  }
  if (!fitmentIncludesYear(raw, year)) return { compatible: false, reason: 'year_mismatch', label: 'Model year not listed' };
  const text = normalizeFitmentText(raw);
  const make = normalizeFitmentText(vehicle.make);
  const model = normalizeFitmentText(vehicle.model);
  if (!(' ' + text + ' ').includes(' ' + make + ' ')) return { compatible: false, reason: 'make_mismatch', label: 'Vehicle make not listed' };
  if (!(' ' + text + ' ').includes(' ' + model + ' ')) return { compatible: false, reason: 'model_mismatch', label: 'Vehicle model not listed' };
  for (const field of ['trim', 'engine']) {
    const declared = declaredValues(raw, field);
    const requested = normalizeFitmentText(vehicle[field]);
    if (declared.length && !variantMatches(declared, requested)) {
      return { compatible: false, reason: field + '_mismatch', label: field === 'trim' ? 'Trim does not match' : 'Engine does not match' };
    }
  }
  const unconfirmed = ['trim', 'engine'].filter(field => String(vehicle[field] || '').trim() && !declaredValues(raw, field).length);
  if (unconfirmed.length) {
    const details = unconfirmed.map(field => field === 'trim' ? 'trim' : 'engine').join(' and ');
    return {
      compatible: true,
      confidence: 'partial',
      reason: 'variant_unconfirmed',
      label: 'Year, make and model match; ' + details + ' not confirmed by seller'
    };
  }
  return { compatible: true, confidence: 'listed', reason: 'listed_match', label: 'Matches the seller-listed vehicle details' };
}


function summarizeVehicleFitment(listings, vehicle) {
  const rows = Array.isArray(listings) ? listings : [];
  const results = rows.map(listing => ({
    listing,
    ...vehicleFitmentExplanation(listing, vehicle)
  }));
  const compatible = results.filter(result => result.compatible);
  const confirmed = compatible.filter(result => result.confidence === 'listed');
  const partial = compatible.filter(result => result.confidence === 'partial');
  return {
    total: results.length,
    compatible: compatible.length,
    confirmed: confirmed.length,
    partial: partial.length,
    incompatible: results.length - compatible.length,
    results
  };
}


/**
 * Return listings that meet the buyer's requested fitment confidence.
 * By default only seller-declared year/make/model/known variants are shown.
 * Buyers may opt into partial matches, which are explicitly unconfirmed.
 */
function filterListingsByFitmentConfidence(listings, vehicle, options = {}) {
  const includePartial = options.includePartial === true;
  const summary = summarizeVehicleFitment(listings, vehicle);
  return summary.results.filter(result =>
    result.compatible && (result.confidence === 'listed' ||
      (includePartial && result.confidence === 'partial'))
  );
}

module.exports = { vehicleFitmentExplanation, summarizeVehicleFitment, filterListingsByFitmentConfidence };
