'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { buyerFitmentBadge } = require('../lib/buyer-fitment-badge');

test('labels matching seller-entered fitment without implying independent verification', () => {
  assert.deepEqual(buyerFitmentBadge({ compatible: true, confidence: 'listed' }), {
    level: 'seller_listed',
    label: 'Seller-listed fitment · verify before ordering',
    detail: 'The seller entered matching vehicle details. PartsPlug has not independently verified OEM or physical compatibility; confirm the exact part number, trim and engine with the seller.'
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

test('does not claim seller-listed fitment is OEM-certified or guaranteed', () => {
  const badge = buyerFitmentBadge({ compatible: true, confidence: 'listed' });
  assert.notEqual(badge.level, 'confirmed');
  assert.match(badge.detail, /not independently verified OEM or physical compatibility/i);
});
