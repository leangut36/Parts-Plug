'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { vehicleFitmentExplanation, summarizeVehicleFitment } = require('../lib/fitment-explainer');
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
test('summarizes confirmed, partial and incompatible listings without losing explanations', () => {
  const summary = summarizeVehicleFitment([
    { id: 'confirmed', fitment: '2018 BMW X3; trim: M40i; engine: B58' },
    { id: 'partial', fitment: '2018 BMW X3' },
    { id: 'wrong', fitment: '2018 BMW X5' }
  ], vehicle);
  assert.deepEqual({ total: summary.total, compatible: summary.compatible, confirmed: summary.confirmed, partial: summary.partial, incompatible: summary.incompatible },
    { total: 3, compatible: 2, confirmed: 1, partial: 1, incompatible: 1 });
  assert.deepEqual(summary.results.map(result => result.listing.id), ['confirmed', 'partial', 'wrong']);
  assert.equal(summary.results[1].reason, 'variant_unconfirmed');
  assert.equal(summary.results[2].reason, 'model_mismatch');
});
test('fitment summary safely handles missing listing arrays and incomplete vehicles', () => {
  const empty = summarizeVehicleFitment(null, vehicle);
  assert.equal(empty.total, 0);
  assert.equal(empty.compatible, 0);
  const invalid = summarizeVehicleFitment([{ fitment: '2018 BMW X3' }], null);
  assert.equal(invalid.incompatible, 1);
  assert.equal(invalid.results[0].reason, 'vehicle_incomplete');
});
test('requires an exact seller-declared trim or engine alternative', () => {
  assert.equal(vehicleFitmentExplanation({ fitment: '2018 BMW X3; trim: M40i Competition; engine: B58' }, vehicle).reason, 'trim_mismatch');
  assert.equal(vehicleFitmentExplanation({ fitment: '2018 BMW X3; trim: M40i; engine: B58TU' }, vehicle).reason, 'engine_mismatch');
  assert.equal(vehicleFitmentExplanation({ fitment: '2018 BMW X3; trim: xDrive30i / M40i; engine: B48 / B58' }, vehicle).confidence, 'listed');
});
test('rejects impossible garage model years before comparing seller fitment', () => {
  assert.equal(vehicleFitmentExplanation({ fitment: '2018 BMW X3' }, { ...vehicle, year: 1899 }).reason, 'invalid_vehicle_year');
  assert.equal(vehicleFitmentExplanation({ fitment: '2018 BMW X3' }, { ...vehicle, year: new Date().getFullYear() + 3 }).reason, 'invalid_vehicle_year');
});
test('explains reversed seller year ranges using every supported range separator', () => {
  for (const fitment of ['2020-2016 BMW X3', '2020–2016 BMW X3', '2020 to 2016 BMW X3', '2020 through 2016 BMW X3']) {
    const result = vehicleFitmentExplanation({ fitment }, vehicle);
    assert.deepEqual({ reason: result.reason, label: result.label }, {
      reason: 'invalid_fitment_range',
      label: 'Seller fitment year range runs backwards'
    });
  }
});
