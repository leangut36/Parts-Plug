'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { filterListingsByFitmentConfidence } = require('../lib/fitment-explainer');

const vehicle = { year: 2018, make: 'BMW', model: 'X3', trim: 'M40i', engine: 'B58' };
const rows = [
  { id: 'confirmed', fitment: '2016-2020 BMW X3; trim: M40i; engine: B58' },
  { id: 'partial', fitment: '2018 BMW X3' },
  { id: 'wrong-trim', fitment: '2018 BMW X3; trim: xDrive30i' },
  { id: 'wrong-model', fitment: '2018 BMW X5; trim: M40i; engine: B58' }
];

test('fitment filter defaults to seller-confirmed variants only', () => {
  assert.deepEqual(filterListingsByFitmentConfidence(rows, vehicle).map(x => x.listing.id), ['confirmed']);
});

test('buyer can opt into partial matches without admitting explicit conflicts', () => {
  assert.deepEqual(filterListingsByFitmentConfidence(rows, vehicle, { includePartial: true }).map(x => x.listing.id), ['confirmed', 'partial']);
});

test('partial results retain the warning explaining unconfirmed variants', () => {
  const result = filterListingsByFitmentConfidence(rows, vehicle, { includePartial: true });
  assert.equal(result[1].confidence, 'partial');
  assert.match(result[1].label, /not confirmed by seller/);
});

test('incomplete garage data never produces a confirmed match', () => {
  assert.deepEqual(filterListingsByFitmentConfidence(rows, null), []);
});
