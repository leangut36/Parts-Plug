'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { validatePublicBuild } = require('../lib/public-build-validation');

const valid = {
  title: 'B58 street build',
  description: 'Daily-driven BMW project with suspension and cooling upgrades.',
  vehicle: { year: 2018, make: 'BMW', model: 'X3 M40i' },
  photos: ['https://cdn.example.com/build/front.jpg']
};

test('accepts a complete public build and trims user-entered text', () => {
  const result = validatePublicBuild({ ...valid, title: '  B58 street build  ' });
  assert.equal(result.valid, true);
  assert.equal(result.normalized.title, 'B58 street build');
  assert.deepEqual(result.errors, []);
});

test('requires title, vehicle identity, description and at least one photo', () => {
  const result = validatePublicBuild({});
  assert.equal(result.valid, false);
  assert.deepEqual(result.errors.map(error => error.field), ['title', 'vehicle.make', 'vehicle.model', 'vehicle.year', 'description', 'photos']);
});

test('rejects invalid vehicle years and non-HTTPS photo URLs', () => {
  const result = validatePublicBuild({ ...valid, vehicle: { ...valid.vehicle, year: 1700 }, photos: ['http://example.com/photo.jpg'] });
  assert.equal(result.errors.some(error => error.field === 'vehicle.year'), true);
  assert.equal(result.errors.some(error => error.code === 'invalid_url'), true);
});

test('enforces title, description and photo-count limits', () => {
  const result = validatePublicBuild({ ...valid, title: 'x'.repeat(81), description: 'x'.repeat(2001), photos: Array(13).fill('https://cdn.example.com/p.jpg') });
  assert.deepEqual(result.errors.map(error => error.code), ['too_long', 'too_long', 'too_many']);
});

test('rejects non-object input without throwing', () => {
  assert.equal(validatePublicBuild(null).valid, false);
  assert.equal(validatePublicBuild('build').valid, false);
});
