const test = require('node:test');
const assert = require('node:assert/strict');
const { indexSellerFollowerCounts, sellerFollowerCount, adjustSellerFollowerCount } = require('../lib/seller-follower-counts');

test('indexes aggregate follower counts by seller without exposing follower identities', () => {
  assert.deepEqual(indexSellerFollowerCounts([
    { seller_id: 'seller-a', follower_count: 12 },
    { seller_id: 'seller-b', follower_count: '3' }
  ]), { 'seller-a': 12, 'seller-b': 3 });
});

test('ignores malformed aggregate rows and negative counts', () => {
  assert.deepEqual(indexSellerFollowerCounts([
    null, { seller_id: '', follower_count: 4 },
    { seller_id: 'seller-a', follower_count: -1 },
    { seller_id: 'seller-b', follower_count: 'many' }
  ]), {});
});

test('returns zero for missing sellers and malformed lookup input', () => {
  const counts = indexSellerFollowerCounts([{ seller_id: 'seller-a', follower_count: 2 }]);
  assert.equal(sellerFollowerCount(counts, 'seller-a'), 2);
  assert.equal(sellerFollowerCount(counts, 'seller-b'), 0);
  assert.equal(sellerFollowerCount(null, 'seller-a'), 0);
  assert.equal(sellerFollowerCount(counts, null), 0);
});

test('adjusts a seller total only after a successful follow or unfollow', () => {
  const initial = { 'seller-a': 4 };
  assert.deepEqual(adjustSellerFollowerCount(initial, 'seller-a', 1), { 'seller-a': 5 });
  assert.deepEqual(adjustSellerFollowerCount(initial, 'seller-a', -1), { 'seller-a': 3 });
  assert.deepEqual(adjustSellerFollowerCount({ 'seller-a': 0 }, 'seller-a', -1), { 'seller-a': 0 });
  assert.deepEqual(adjustSellerFollowerCount(initial, 'seller-a', 2), initial);
  assert.deepEqual(initial, { 'seller-a': 4 });
});
