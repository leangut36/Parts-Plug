const test = require('node:test');
const assert = require('node:assert/strict');
const { filterFollowedSellers } = require('../lib/followed-seller-filter');

test('returns the original seller set when the filter is disabled', () => {
  const sellers = [{ userId: 'a' }, { userId: 'b' }];
  assert.equal(filterFollowedSellers(sellers, ['a'], false), sellers);
});

test('shows only followed sellers when enabled', () => {
  assert.deepEqual(
    filterFollowedSellers([{ userId: 'a' }, { userId: 'b' }, { userId: 'c' }], ['c', 'a'], true),
    [{ userId: 'a' }, { userId: 'c' }]
  );
});

test('does not expose followed identities or synthesize missing seller rows', () => {
  assert.deepEqual(
    filterFollowedSellers([{ userId: 'a' }], ['a', 'private-user-without-profile'], true),
    [{ userId: 'a' }]
  );
});

test('handles malformed collections and ignores invalid identifiers', () => {
  assert.deepEqual(filterFollowedSellers(null, ['a'], true), []);
  assert.deepEqual(filterFollowedSellers([{ userId: 'a' }, null, {}], [null, '', 4], true), []);
});
