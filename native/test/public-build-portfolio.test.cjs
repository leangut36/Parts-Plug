const test = require('node:test');
const assert = require('node:assert/strict');
const { publicBuildPortfolioSummary } = require('../lib/public-build-portfolio');

test('summarizes only the selected creator portfolio', () => {
  const result = publicBuildPortfolioSummary('seller-a', [
    { id:'1', owner:'seller-a', vehicle:'BMW M3', photoPaths:['a','b'], createdAt:'2026-12-20T10:00:00Z' },
    { id:'2', owner:'seller-a', vehicle:'BMW M3', photo_paths:['c'], created_at:'2026-12-22T10:00:00Z' },
    { id:'3', owner:'seller-b', vehicle:'Honda Civic', photoPaths:['d'] }
  ]);
  assert.deepEqual(result, { projectCount:2, vehicleCount:1, photoCount:3, latestBuildAt:'2026-12-22T10:00:00.000Z' });
});

test('counts distinct vehicles without case or whitespace differences', () => {
  const result = publicBuildPortfolioSummary('a', [
    {id:'1',owner:'a',vehicle:' BMW   M3 '},
    {id:'2',owner:'a',vehicle:'bmw m3'},
    {id:'3',owner:'a',vehicle:'Honda Civic'}
  ]);
  assert.equal(result.vehicleCount, 2);
});

test('ignores malformed builds, photos and timestamps', () => {
  const result = publicBuildPortfolioSummary('a', [
    null, {id:'1',owner:'a',vehicle:4,photoPaths:['x',null],createdAt:'invalid'},
    {id:'2',owner:'a',vehicle:'',photo_paths:'bad',created_at:'also-invalid'},
    {id:'3',owner:'',vehicle:'BMW'}
  ]);
  assert.deepEqual(result, {projectCount:2,vehicleCount:0,photoCount:1,latestBuildAt:null});
});

test('does not expose another creator portfolio for blank or missing identity', () => {
  assert.deepEqual(publicBuildPortfolioSummary('', [{id:'1',owner:'a',vehicle:'BMW'}]),
    {projectCount:0,vehicleCount:0,photoCount:0,latestBuildAt:null});
});

test('handles empty portfolio and deterministic latest timestamp', () => {
  assert.deepEqual(publicBuildPortfolioSummary('a', []),
    {projectCount:0,vehicleCount:0,photoCount:0,latestBuildAt:null});
});
