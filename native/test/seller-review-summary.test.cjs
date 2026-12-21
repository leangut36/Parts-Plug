const test = require('node:test');
const assert = require('node:assert/strict');
const { indexSellerReviewSummaries, mergeSellerReviewSummaries } = require('../lib/seller-review-summary');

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

test('review summary RPC errors are isolated from public seller directory data', () => {
  const { sellerReviewSummaryResult } = require('../lib/seller-review-summary');
  assert.deepEqual(sellerReviewSummaryResult(null, { message: 'RPC unavailable' }), {
    summaries: {}, unavailable: true
  });
});

test('successful summary data remains available for directory ranking', () => {
  const { sellerReviewSummaryResult } = require('../lib/seller-review-summary');
  assert.deepEqual(sellerReviewSummaryResult([
    { seller_id: 'seller-a', review_count: 8, average_rating: 4.875 }
  ], null), {
    summaries: { 'seller-a': { reviewCount: 8, averageRating: 4.88 } },
    unavailable: false
  });
});

test('later seller pages merge review aggregates without erasing earlier pages', () => {
  assert.deepEqual(mergeSellerReviewSummaries(
    { 'seller-a': { reviewCount: 8, averageRating: 4.5 } },
    { 'seller-b': { reviewCount: 3, averageRating: 5 } }
  ), {
    'seller-a': { reviewCount: 8, averageRating: 4.5 },
    'seller-b': { reviewCount: 3, averageRating: 5 }
  });
});

test('new page summary refreshes an existing seller aggregate', () => {
  assert.deepEqual(mergeSellerReviewSummaries(
    { 'seller-a': { reviewCount: 2, averageRating: 3 } },
    { 'seller-a': { reviewCount: 4, averageRating: 4.5 } }
  ), { 'seller-a': { reviewCount: 4, averageRating: 4.5 } });
});
