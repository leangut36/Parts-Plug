'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { normalizeEngineCode, garageEngineCode } = require('../lib/fitment-engine');

test('engine codes normalize case and whitespace', () => {
  assert.equal(normalizeEngineCode(' k20 c1 '), 'K20C1');
});
test('VIN-decoded garage engine model is used for compatibility', () => {
  assert.equal(garageEngineCode({ specs: { engine: { model: 'L15B7' } } }), 'L15B7');
});
test('serialized garage specs are supported', () => {
  assert.equal(garageEngineCode({ specs: JSON.stringify({ engine: { model: 'K20C1' } }) }), 'K20C1');
});
test('legacy engine fields are supported', () => {
  assert.equal(garageEngineCode({ specs: { engine_model: 'B58' } }), 'B58');
});
test('missing or malformed engine data stays unknown', () => {
  assert.equal(garageEngineCode({ specs: '{bad json' }), '');
  assert.equal(garageEngineCode(null), '');
});
test('parts search enforces explicit engine fitment without rejecting universal-engine rows', () => {
  const source = readFileSync('server.js', 'utf8');
  assert.match(source, /f\.engine IS NULL OR trim\(f\.engine\)=''/);
  assert.match(source, /garageEngineCode\(g\)/);
  assert.match(source, /@engine/);
});
