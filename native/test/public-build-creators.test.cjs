const test = require('node:test');
const assert = require('node:assert/strict');
const { indexPublicBuildCreators, publicBuildCreatorLabel } = require('../lib/public-build-creators');

test('indexes public creator display names by user id', () => {
  assert.deepEqual(indexPublicBuildCreators([
    { user_id: 'seller-1', display_name: 'Northside Parts' },
    { user_id: 'seller-2', display_name: 'Track Shop' }
  ]), { 'seller-1': 'Northside Parts', 'seller-2': 'Track Shop' });
});

test('ignores rows without a usable id or public name', () => {
  assert.deepEqual(indexPublicBuildCreators([
    { user_id: '', display_name: 'Hidden' },
    { user_id: 'seller-1', display_name: '  ' },
    null
  ]), {});
});

test('strips control characters and bounds public names', () => {
  const name = 'A'.repeat(70) + '\n';
  assert.equal(indexPublicBuildCreators([{ user_id: 'seller-1', display_name: name }])['seller-1'].length, 60);
  assert.equal(indexPublicBuildCreators([{ user_id: 'seller-1', display_name: 'Shop\u0000Name' }])['seller-1'], 'ShopName');
});

test('shows the public name when available', () => {
  assert.equal(publicBuildCreatorLabel('seller-1', { 'seller-1': 'Northside Parts' }), 'Northside Parts');
});

test('uses a privacy-safe fallback for missing creator profiles', () => {
  assert.equal(publicBuildCreatorLabel('seller-2', {}), 'PartsPlug member');
  assert.equal(publicBuildCreatorLabel(null, {}), 'PartsPlug member');
});
