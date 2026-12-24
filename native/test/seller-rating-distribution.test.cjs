const test = require('node:test');
const assert = require('node:assert/strict');
const { indexSellerRatingDistribution } = require('../lib/seller-rating-distribution');

test('groups verified delivered-purchase ratings by seller and star', () => {
  assert.deepEqual(indexSellerRatingDistribution([
    { seller_id: 'seller-a', rating: 5, review_count: '3' },
    { seller_id: 'seller-a', rating: 4, review_count: 2 },
    { seller_id: 'seller-b', rating: 1, review_count: 1 }
  ]), {
    'seller-a': { 1: 0, 2: 0, 3: 0, 4: 2, 5: 3 },
    'seller-b': { 1: 1, 2: 0, 3: 0, 4: 0, 5: 0 }
  });
});
test('ignores invalid ratings, counts and seller identifiers', () => {
  assert.deepEqual(indexSellerRatingDistribution([
    { seller_id: 'x', rating: 0, review_count: 4 },
    { seller_id: 'x', rating: 6, review_count: 2 },
    { seller_id: 'x', rating: 5, review_count: 0 },
    { seller_id: '', rating: 5, review_count: 1 },
    null
  ]), {});
});
test('handles empty or malformed RPC responses', () => {
  assert.deepEqual(indexSellerRatingDistribution(null), {});
  assert.deepEqual(indexSellerRatingDistribution({ rows: [] }), {});
});
test('accumulates repeated seller and rating buckets', () => {
  assert.equal(indexSellerRatingDistribution([
    { seller_id: 'x', rating: 5, review_count: 2 },
    { seller_id: 'x', rating: 5, review_count: 3 }
  ]).x[5], 5);
});

test('rejects unsafe integer counts and overflowing duplicate buckets', () => {
  const max = Number.MAX_SAFE_INTEGER;
  assert.deepEqual(indexSellerRatingDistribution([
    { seller_id: 'unsafe', rating: 5, review_count: max + 1 },
    { seller_id: 'safe', rating: 5, review_count: max },
    { seller_id: 'safe', rating: 5, review_count: 1 }
  ]), {
    safe: { 1: 0, 2: 0, 3: 0, 4: 0, 5: max }
  });
});
