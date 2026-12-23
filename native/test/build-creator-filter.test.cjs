'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { filterBuildsByCreator } = require('../lib/build-creator-filter');
const builds = [
  { id: '1', owner: 'seller-a', title: 'M3' },
  { id: '2', owner: 'seller-b', title: 'Civic' },
  { id: '3', owner: 'seller-a', title: 'X3' },
  { id: '4', owner: null, title: 'Anonymous' }
];
test('filters public builds to the selected creator', () => {
  assert.deepEqual(filterBuildsByCreator(builds, 'seller-a').map(x => x.id), ['1', '3']);
});
test('creator matching trims and ignores UUID casing', () => {
  assert.equal(filterBuildsByCreator([{ owner: 'ABC-123' }], ' abc-123 ').length, 1);
});
test('empty creator selection preserves the supplied build list', () => {
  assert.equal(filterBuildsByCreator(builds, '').length, 4);
});
test('missing or malformed build lists safely return an empty list', () => {
  assert.deepEqual(filterBuildsByCreator(null, 'seller-a'), []);
  assert.deepEqual(filterBuildsByCreator({}, 'seller-a'), []);
});
test('builds without a matching owner are excluded', () => {
  assert.deepEqual(filterBuildsByCreator(builds, 'seller-z'), []);
});
