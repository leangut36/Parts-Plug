'use strict';

function buyerFitmentBadge(result) {
  if (!result || result.compatible !== true) return null;
  if (result.confidence === 'listed') {
    return {
      level: 'confirmed',
      label: 'Seller-listed fitment',
      detail: 'The seller listed your vehicle details, including supplied trim and engine.'
    };
  }
  if (result.confidence === 'partial' && result.reason === 'variant_unconfirmed') {
    return {
      level: 'caution',
      label: 'Partial fitment — verify before ordering',
      detail: typeof result.label === 'string' ? result.label : 'Trim or engine compatibility has not been confirmed by the seller.'
    };
  }
  return null;
}

module.exports = { buyerFitmentBadge };
