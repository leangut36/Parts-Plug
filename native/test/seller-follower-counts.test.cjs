const test = require('node:test');
const assert = require('node:assert/strict');
const { indexSellerFollowerCounts, sellerFollowerCount } = require('../lib/seller-follower-counts');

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
