'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { rankBuildForVehicle, recommendBuildsForVehicle } = require('../lib/build-vehicle-recommendations');
const vehicle = { year: 2018, make: 'BMW', model: 'X3', trim: 'M40i', engine: 'B58' };
const row = (id, value, date='2026-12-20') => ({ id, owner:'seller', title:id, vehicle:value, created_at:date });

test('ranks exact year make model trim and engine above partial identity matches', () => {
  const result = recommendBuildsForVehicle([row('base','2018 BMW X3'), row('trim','2018 BMW X3 M40i'), row('exact','2018 BMW X3 M40i B58')], vehicle);
  assert.deepEqual(result.map(item => item.id), ['exact','trim','base']);
  assert.equal(result[0].vehicleMatch.match, 'year_make_model_trim_engine');
});
test('rejects model substring collisions, wrong years and description-only mentions', () => {
  const rows = [row('x30','2018 BMW X30 M40i B58'), row('wrong-year','2017 BMW X3 M40i B58'), { ...row('description','2018 Honda Civic'), description:'2018 BMW X3 M40i B58' }];
  assert.deepEqual(recommendBuildsForVehicle(rows, vehicle), []);
});
test('uses recency as deterministic tie-breaker and caps result count', () => {
  const rows = [row('older','2018 BMW X3','2026-12-18'), row('newer','2018 BMW X3','2026-12-21')];
  assert.deepEqual(recommendBuildsForVehicle(rows, vehicle, 1).map(item => item.id), ['newer']);
});
test('fails closed for incomplete garage identity and malformed rows', () => {
  assert.deepEqual(recommendBuildsForVehicle([row('a','2018 BMW X3')], {year:2018, make:'BMW'}), []);
  assert.equal(rankBuildForVehicle(null, vehicle), null);
});
test('does not mutate the public build collection', () => {
  const rows = [row('b','2018 BMW X3'), row('a','2018 BMW X3')];
  const before = rows.map(item => item.id);
  recommendBuildsForVehicle(rows, vehicle);
  assert.deepEqual(rows.map(item => item.id), before);
});
