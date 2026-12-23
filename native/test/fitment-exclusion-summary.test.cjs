'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { summarizeFitmentExclusions } = require('../lib/fitment-exclusion-summary');

const vehicle = { year: 2018, make: 'BMW', model: 'X3', trim: 'M40i', engine: 'B58' };

test('groups excluded listings by actionable mismatch reason', () => {
  const result = summarizeFitmentExclusions([
    { fitment: '2017 BMW X3' },
    { fitment: '2018 Audi X3' },
    { fitment: '2018 BMW X5' },
    { fitment: '2018 BMW X3; trim: xDrive30i' },
    { fitment: '2018 BMW X3; engine: B48' },
    { fitment: '2018 BMW X3; trim: M40i; engine: B58' }
  ], vehicle);
  assert.equal(result.total, 6);
  assert.equal(result.excluded, 5);
  assert.deepEqual(result.reasons.map(row => row.code), [
    'engine_mismatch', 'make_mismatch', 'model_mismatch', 'trim_mismatch', 'year_mismatch'
  ]);
});

test('sorts common exclusion reasons first and uses stable alphabetical tie breaks', () => {
  const result = summarizeFitmentExclusions([
    { fitment: '2017 BMW X3' }, { fitment: '2016 BMW X3' },
    { fitment: '2018 Audi X3' }, { fitment: '2018 Lexus X3' }
  ], vehicle);
  assert.deepEqual(result.reasons.map(row => [row.code, row.count]), [
    ['make_mismatch', 2], ['year_mismatch', 2]
  ]);
});

test('does not count partial fitment as excluded', () => {
  const result = summarizeFitmentExclusions([
    { fitment: '2018 BMW X3' },
    { fitment: '2018 BMW X3; trim: M40i; engine: B58' }
  ], vehicle);
  assert.equal(result.excluded, 0);
  assert.deepEqual(result.reasons, []);
});

test('handles missing arrays and incomplete vehicle data safely', () => {
  assert.deepEqual(summarizeFitmentExclusions(null, vehicle), { total: 0, excluded: 0, reasons: [] });
  const result = summarizeFitmentExclusions([{ fitment: '2018 BMW X3' }], null);
  assert.equal(result.excluded, 1);
  assert.equal(result.reasons[0].code, 'vehicle_incomplete');
});

test('normalizes unknown explanation codes to a safe fallback label', () => {
  const result = summarizeFitmentExclusions([{}], vehicle);
  assert.equal(result.reasons[0].label, 'Seller has not supplied fitment');
});
