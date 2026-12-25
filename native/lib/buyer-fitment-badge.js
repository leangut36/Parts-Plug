'use strict';

function buyerFitmentBadge(result) {
  if (!result || result.compatible !== true) return null;
  if (result.confidence === 'listed') {
    return {
      level: 'seller_listed',
      label: 'Seller-listed fitment · verify before ordering',
      detail: 'The seller entered matching vehicle details. PartsPlug has not independently verified OEM or physical compatibility; confirm the exact part number, trim and engine with the seller.'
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
