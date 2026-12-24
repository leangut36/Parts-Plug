const test = require('node:test');
const assert = require('node:assert/strict');
const { publicBuildPortfolioSummary } = require('../lib/public-build-portfolio');

test('summarizes only the selected creator portfolio and its completeness', () => {
  const result = publicBuildPortfolioSummary('seller-a', [
    { id:'1', owner:'seller-a', title:'M3 street build', vehicle:'BMW M3', description:'Weekend street setup', photoPaths:['a','b'], createdAt:'2026-12-20T10:00:00Z' },
    { id:'2', owner:'seller-a', title:'Track project', vehicle:'BMW M3', photo_paths:['c'], created_at:'2026-12-22T10:00:00Z' },
    { id:'3', owner:'seller-b', title:'Civic', vehicle:'Honda Civic', description:'Build', photoPaths:['d'] }
  ]);
  assert.equal(result.projectCount,2); assert.equal(result.vehicleCount,1); assert.equal(result.photoCount,3);
  assert.equal(result.latestBuildAt,'2026-12-22T10:00:00.000Z'); assert.equal(result.completeProjectCount,1);
  assert.equal(result.needsWorkCount,1); assert.equal(result.qualityPercent,88);
  assert.deepEqual(result.nextAction,{key:'description',label:'Add a build description',affected:1});
});

test('counts distinct vehicles without case or whitespace differences', () => {
  const result = publicBuildPortfolioSummary('a', [
    {id:'1',owner:'a',vehicle:' BMW   M3 '}, {id:'2',owner:'a',vehicle:'bmw m3'}, {id:'3',owner:'a',vehicle:'Honda Civic'}
  ]);
  assert.equal(result.vehicleCount,2);
});

test('ignores malformed builds, photos and timestamps', () => {
  const result = publicBuildPortfolioSummary('a', [null,{id:'1',owner:'a',vehicle:4,photoPaths:['x',null],createdAt:'invalid'},{id:'2',owner:'a',vehicle:'',photo_paths:'bad',created_at:'also-invalid'},{id:'3',owner:'',vehicle:'BMW'}]);
  assert.equal(result.projectCount,2); assert.equal(result.photoCount,1); assert.equal(result.qualityPercent,13);
});

test('does not expose another creator portfolio for blank or missing identity', () => {
  assert.deepEqual(publicBuildPortfolioSummary('',[{id:'1',owner:'a',vehicle:'BMW'}]),{projectCount:0,vehicleCount:0,photoCount:0,latestBuildAt:null,qualityPercent:0,completeProjectCount:0,needsWorkCount:0,nextAction:null});
});

test('handles empty portfolio safely', () => {
  assert.equal(publicBuildPortfolioSummary('a',[]).qualityPercent,0);
  assert.equal(publicBuildPortfolioSummary('a',[]).nextAction,null);
});

test('marks fully documented projects complete with no corrective action', () => {
  const result=publicBuildPortfolioSummary('a',[{id:'1',owner:'a',title:'S5',vehicle:'BMW S5',description:'Full restoration',photoPaths:['photo']}]);
  assert.equal(result.qualityPercent,100); assert.equal(result.completeProjectCount,1); assert.equal(result.nextAction,null);
});
