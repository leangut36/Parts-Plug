'use strict';

const { normalizeFitmentText, fitmentIncludesYear } = require('./garage');

function declaredValue(raw, field) {
  const match = String(raw || '').match(new RegExp('(?:^|[;,\\n])\\s*' + field + '\\s*:\\s*([^;,\\n]+)', 'i'));
  return match ? normalizeFitmentText(match[1]) : '';
}

function vehicleFitmentExplanation(listing, vehicle) {
  if (!vehicle || !Number.isInteger(Number(vehicle.year)) || !vehicle.make || !vehicle.model) {
    return { compatible: false, reason: 'vehicle_incomplete', label: 'Complete your vehicle details' };
  }
  const raw = String(listing?.fitment || '').trim();
  if (!raw) return { compatible: false, reason: 'fitment_missing', label: 'Seller has not specified fitment' };
  if (!fitmentIncludesYear(raw, Number(vehicle.year))) return { compatible: false, reason: 'year_mismatch', label: 'Model year not listed' };
  const text = normalizeFitmentText(raw);
  const make = normalizeFitmentText(vehicle.make);
  const model = normalizeFitmentText(vehicle.model);
  if (!(' ' + text + ' ').includes(' ' + make + ' ')) return { compatible: false, reason: 'make_mismatch', label: 'Vehicle make not listed' };
  if (!(' ' + text + ' ').includes(' ' + model + ' ')) return { compatible: false, reason: 'model_mismatch', label: 'Vehicle model not listed' };
  for (const field of ['trim', 'engine']) {
    const declared = declaredValue(raw, field);
    const requested = normalizeFitmentText(vehicle[field]);
    if (declared && (!requested || !(declared === requested || declared.split(' ').every(token => requested.split(' ').includes(token))))) {
      return { compatible: false, reason: field + '_mismatch', label: field === 'trim' ? 'Trim does not match' : 'Engine does not match' };
    }
  }
  return { compatible: true, reason: 'listed_match', label: 'Matches the seller-listed vehicle details' };
}

module.exports = { vehicleFitmentExplanation };
