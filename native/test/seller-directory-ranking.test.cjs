const test = require('node:test');
const assert = require('node:assert/strict');
const { rankSellerDirectory } = require('../lib/seller-directory-ranking');

const sellers = [
  { userId: 'b', displayName: 'Bravo' },
  { userId: 'a', displayName: 'Alpha' },
  { userId: 'c', displayName: 'Charlie' },
  null
];
const reviews = {
  a: { averageRating: 4.8, reviewCount: 4 },
  b: { averageRating: 4.9, reviewCount: 8 },
  c: { averageRating: 4.9, reviewCount: 12 }
};

test('default directory remains alphabetical and includes new sellers without reviews', () => {
  assert.deepEqual(rankSellerDirectory(sellers, reviews).map(s => s.userId), ['a', 'b', 'c']);
});
test('top rated sorts by average, then review count, then stable shop name', () => {
  assert.deepEqual(rankSellerDirectory(sellers, reviews, { sort: 'top_rated' }).map(s => s.userId), ['c', 'b', 'a']);
});
test('minimum verified review threshold excludes sellers below threshold and unrated sellers', () => {
  assert.deepEqual(rankSellerDirectory(sellers, reviews, { minReviews: 5 }).map(s => s.userId), ['b', 'c']);
});
test('invalid sort and unsafe thresholds fall back to inclusive alphabetical results', () => {
  assert.deepEqual(rankSellerDirectory(sellers, reviews, { sort: 'unknown', minReviews: -1 }).map(s => s.userId), ['a', 'b', 'c']);
});
test('missing inputs are safe', () => {
  assert.deepEqual(rankSellerDirectory(null, null), []);
});
