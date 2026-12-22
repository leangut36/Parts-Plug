'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { buyerFitmentBadge } = require('../lib/buyer-fitment-badge');

test('labels seller-listed fitment without claiming guaranteed compatibility', () => {
  assert.deepEqual(buyerFitmentBadge({ compatible: true, confidence: 'listed' }), {
    level: 'confirmed',
    label: 'Seller-listed fitment',
    detail: 'The seller listed your vehicle details, including supplied trim and engine.'
  });
});

test('warns buyers when trim or engine details remain unconfirmed', () => {
  assert.deepEqual(buyerFitmentBadge({
    compatible: true, confidence: 'partial', reason: 'variant_unconfirmed',
    label: 'Year, make and model match; trim and engine not confirmed by seller'
  }), {
    level: 'caution',
    label: 'Partial fitment — verify before ordering',
    detail: 'Year, make and model match; trim and engine not confirmed by seller'
  });
});

test('does not badge incompatible or unknown fitment results', () => {
  assert.equal(buyerFitmentBadge({ compatible: false, reason: 'model_mismatch' }), null);
  assert.equal(buyerFitmentBadge(null), null);
  assert.equal(buyerFitmentBadge({ compatible: true, confidence: 'unknown' }), null);
});

test('uses a safe fallback when partial result has no explanation', () => {
  assert.equal(
    buyerFitmentBadge({ compatible: true, confidence: 'partial', reason: 'variant_unconfirmed' }).detail,
    'Trim or engine compatibility has not been confirmed by the seller.'
  );
});
