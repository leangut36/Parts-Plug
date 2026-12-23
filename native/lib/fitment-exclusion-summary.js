'use strict';

const { vehicleFitmentExplanation } = require('./fitment-explainer');

const REASON_LABELS = Object.freeze({
  vehicle_incomplete: 'Complete your garage vehicle details',
  invalid_vehicle_year: 'Invalid vehicle model year',
  fitment_missing: 'Seller has not supplied fitment',
  invalid_fitment_range: 'Seller year range needs correction',
  year_mismatch: 'Model year not listed',
  make_mismatch: 'Vehicle make not listed',
  model_mismatch: 'Vehicle model not listed',
  trim_mismatch: 'Trim restriction does not match',
  engine_mismatch: 'Engine restriction does not match'
});

function summarizeFitmentExclusions(listings, vehicle) {
  const rows = Array.isArray(listings) ? listings : [];
  const counts = new Map();
  let excluded = 0;
  for (const listing of rows) {
    const result = vehicleFitmentExplanation(listing, vehicle);
    if (result.compatible) continue;
    excluded += 1;
    const reason = REASON_LABELS[result.reason] ? result.reason : 'fitment_missing';
    counts.set(reason, (counts.get(reason) || 0) + 1);
  }
  const reasons = Array.from(counts, ([code, count]) => ({
    code,
    count,
    label: REASON_LABELS[code]
  })).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
  return { total: rows.length, excluded, reasons };
}

module.exports = { summarizeFitmentExclusions, REASON_LABELS };
