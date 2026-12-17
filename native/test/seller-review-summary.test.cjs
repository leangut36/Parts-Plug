const test = require('node:test');
const assert = require('node:assert/strict');
const { indexSellerReviewSummaries } = require('../lib/seller-review-summary');

test('indexes aggregate-only feedback by seller without exposing review text', () => {
  assert.deepEqual(indexSellerReviewSummaries([
    { seller_id: 'seller-a', review_count: '3', average_rating: '4.666' },
    { seller_id: 'seller-b', review_count: 1, average_rating: 5, body: 'private review text' }
  ]), {
    'seller-a': { reviewCount: 3, averageRating: 4.67 },
    'seller-b': { reviewCount: 1, averageRating: 5 }
  });
});

test('rejects invalid, empty and out-of-range aggregates', () => {
  assert.deepEqual(indexSellerReviewSummaries([
    { seller_id: 'x', review_count: 0, average_rating: 5 },
    { seller_id: 'y', review_count: 2, average_rating: 8 },
    { seller_id: '', review_count: 2, average_rating: 4 },
    null
  ]), {});
});

test('handles missing RPC data safely', () => {
  assert.deepEqual(indexSellerReviewSummaries(null), {});
});
