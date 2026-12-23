const test = require('node:test');
const assert = require('node:assert/strict');
const { indexPublicBuildCreators, publicBuildCreatorLabel, publicBuildCreatorDetails } = require('../lib/public-build-creators');

test('indexes public creator profiles by user id without private fields', () => {
  assert.deepEqual(indexPublicBuildCreators([{ user_id: 'seller-1', display_name: 'Northside Parts', specialty: 'BMW performance', bio: 'Building reliable street cars', email: 'private@example.com' }, { user_id: 'seller-2', display_name: 'Track Shop' }]), {
    'seller-1': { displayName: 'Northside Parts', specialty: 'BMW performance', bio: 'Building reliable street cars' },
    'seller-2': { displayName: 'Track Shop', specialty: '', bio: '' }
  });
});

test('ignores rows without a usable id or any public profile details', () => {
  assert.deepEqual(indexPublicBuildCreators([{ user_id: '', display_name: 'Hidden' }, { user_id: 'seller-1', display_name: '  ' }, null]), {});
});

test('strips control characters, collapses whitespace and bounds public fields', () => {
  const profile = indexPublicBuildCreators([{ user_id: 'seller-1', display_name: 'Shop' + String.fromCharCode(0) + ' Name', specialty: 'A'.repeat(70), bio: 'B'.repeat(220) }])['seller-1'];
  assert.equal(profile.displayName, 'Shop Name');
  assert.equal(profile.specialty.length, 60);
  assert.equal(profile.bio.length, 180);
});

test('returns public profile details with a privacy-safe fallback', () => {
  const creators = indexPublicBuildCreators([{ user_id: 'seller-1', display_name: 'Northside Parts', specialty: 'BMW', bio: 'Local builder' }]);
  assert.deepEqual(publicBuildCreatorDetails('seller-1', creators), { displayName: 'Northside Parts', specialty: 'BMW', bio: 'Local builder' });
  assert.equal(publicBuildCreatorLabel('seller-2', creators), 'PartsPlug member');
  assert.deepEqual(publicBuildCreatorDetails(null, creators), { displayName: 'PartsPlug member', specialty: '', bio: '' });
});

test('does not expose arbitrary objects as profile text', () => {
  assert.deepEqual(publicBuildCreatorDetails('seller', { seller: { displayName: { secret: 'x' }, specialty: ['private'], bio: 42 } }), { displayName: 'PartsPlug member', specialty: '', bio: '' });
});
