'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { vehicleFitmentExplanation } = require('../lib/fitment-explainer');
const vehicle = { year: 2018, make: 'BMW', model: 'X3', trim: 'M40i', engine: 'B58' };

test('explains compatible exact vehicle and declared variants', () => {
  assert.deepEqual(vehicleFitmentExplanation({ fitment: '2016-2020 BMW X3; trim: M40i; engine: B58' }, vehicle), { compatible: true, reason: 'listed_match', label: 'Matches the seller-listed vehicle details' });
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
test('does not invent variant restrictions when seller lists broad fitment', () => {
  assert.equal(vehicleFitmentExplanation({ fitment: '2018 BMW X3' }, vehicle).compatible, true);
});
