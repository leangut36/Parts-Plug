'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { fitmentTags, summarizeSellerFitmentCoverage } = require('../lib/seller-fitment-coverage');

test('splits fitment text and removes case-insensitive duplicates', () => {
  assert.deepEqual(fitmentTags('BMW F30; bmw f30, G20'), [
    { label: 'BMW F30', key: 'bmw f30' }, { label: 'G20', key: 'g20' }
  ]);
});
test('summarizes active listing coverage and top vehicle platforms', () => {
  const result = summarizeSellerFitmentCoverage([
    { id: '1', fitment: 'BMW F30, BMW G20' }, { id: '2', fitment: 'BMW F30' }, { id: '3', fitment: '' }
  ]);
  assert.equal(result.activeListings, 3);
  assert.equal(result.taggedListings, 2);
  assert.equal(result.coveragePercent, 67);
  assert.equal(result.platformCount, 2);
  assert.equal(result.topPlatforms[0].label, 'BMW F30');
  assert.equal(result.topPlatforms[0].listings, 2);
});
test('excludes sold and terminal listings from seller coverage', () => {
  const result = summarizeSellerFitmentCoverage([
    { id: '1', fitment: 'Civic' }, { id: '2', fitment: 'Accord', sold: true }, { id: '3', fitment: 'Pilot', status: 'archived' }
  ]);
  assert.equal(result.activeListings, 1);
  assert.equal(result.platformCount, 1);
});
test('counts universal fit separately instead of treating it as a vehicle platform', () => {
  const result = summarizeSellerFitmentCoverage([
    { id: '1', fitment: 'Universal; BMW F30' }, { id: '2', fitment: 'Universal fit' }
  ]);
  assert.equal(result.universalListings, 2);
  assert.deepEqual(result.topPlatforms.map(item => item.label), ['BMW F30']);
});
test('supports array-valued vehicle compatibility', () => {
  const result = summarizeSellerFitmentCoverage([{ id: '1', compatible_vehicles: ['Civic FK8', 'Integra DE5'] }]);
  assert.equal(result.taggedListings, 1);
  assert.equal(result.platformCount, 2);
});
test('handles empty, null and malformed inventory safely', () => {
  assert.equal(summarizeSellerFitmentCoverage(null).coveragePercent, 0);
  assert.equal(summarizeSellerFitmentCoverage([null, {}, { fitment: 'Civic' }]).activeListings, 0);
});
test('does not mutate seller inventory or fitment arrays', () => {
  const input = [{ id: '1', fitment: ['Civic', 'Accord'] }];
  const before = JSON.stringify(input);
  summarizeSellerFitmentCoverage(input);
  assert.equal(JSON.stringify(input), before);
});
test('caps displayed platform list at five while retaining full platform count', () => {
  const result = summarizeSellerFitmentCoverage([{ id: '1', fitment: 'A;B;C;D;E;F' }]);
  assert.equal(result.platformCount, 6);
  assert.equal(result.topPlatforms.length, 5);
});
