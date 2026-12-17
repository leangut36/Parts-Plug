'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { vehicleFitmentExplanation } = require('../lib/fitment-explainer');
const vehicle = { year: 2018, make: 'BMW', model: 'X3', trim: 'M40i', engine: 'B58' };

test('explains compatible exact vehicle and declared variants', () => {
  assert.deepEqual(vehicleFitmentExplanation({ fitment: '2016-2020 BMW X3; trim: M40i; engine: B58' }, vehicle), { compatible: true, confidence: 'listed', reason: 'listed_match', label: 'Matches the seller-listed vehicle details' });
});
test('distinguishes incomplete garage data from missing seller fitment', () => {
  assert.equal(vehicleFitmentExplanation({}, null).reason, 'vehicle_incomplete');
  assert.equal(vehicleFitmentExplanation({}, vehicle).reason, 'fitment_missing');
});
test('explains year, make and model mismatches', () => {
  assert.equal(vehicleFitmentExplanation({ fitment: '2017 BMW X3' }, vehicle).reason, 'year_mismatch');
  assert.equal(vehicleFitmentExplanation({ fitment: '2018 Audi X3' }, vehicle).reason, 'make_mismatch');
  assert.equal(vehicleFitmentExplanation({ fitment: '2018 BMW X5' }, vehicle).reason, 'model_mismatch');
});
test('explains explicit trim and engine conflicts', () => {
  assert.equal(vehicleFitmentExplanation({ fitment: '2018 BMW X3; trim: xDrive30i' }, vehicle).reason, 'trim_mismatch');
  assert.equal(vehicleFitmentExplanation({ fitment: '2018 BMW X3; engine: B48' }, vehicle).reason, 'engine_mismatch');
});
test('does not invent a mismatch but warns when known trim and engine are unconfirmed', () => {
  const result = vehicleFitmentExplanation({ fitment: '2018 BMW X3' }, vehicle);
  assert.equal(result.compatible, true);
  assert.equal(result.confidence, 'partial');
  assert.equal(result.reason, 'variant_unconfirmed');
  assert.match(result.label, /trim and engine not confirmed by seller/);
});
test('reports a fully listed match when all supplied vehicle variants are declared', () => {
  const result = vehicleFitmentExplanation({ fitment: '2018 BMW X3; trim: M40i; engine: B58' }, vehicle);
  assert.equal(result.confidence, 'listed');
  assert.equal(result.reason, 'listed_match');
});
test('accepts any seller-declared trim alternative separated by slash or or', () => {
  assert.equal(vehicleFitmentExplanation({ fitment: '2018 BMW X3; trim: xDrive30i / M40i; engine: B58' }, vehicle).confidence, 'listed');
  assert.equal(vehicleFitmentExplanation({ fitment: '2018 BMW X3; trim: xDrive30i or M40i; engine: B58' }, vehicle).confidence, 'listed');
});
test('accepts alternative engine codes but rejects a code outside the declared alternatives', () => {
  assert.equal(vehicleFitmentExplanation({ fitment: '2018 BMW X3; trim: M40i; engine: B48 / B58' }, vehicle).confidence, 'listed');
  assert.equal(vehicleFitmentExplanation({ fitment: '2018 BMW X3; trim: M40i; engine: B48 / N20' }, vehicle).reason, 'engine_mismatch');
});
