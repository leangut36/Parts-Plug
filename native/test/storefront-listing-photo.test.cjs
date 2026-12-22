'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { isSafeListingPhotoPath, storefrontListingPhotoUrl, storefrontListingPhotoLabel } = require('../lib/storefront-listing-photo');

test('accepts safe listing photo object keys', () => {
  assert.equal(isSafeListingPhotoPath('seller-1/part-123.jpg'), true);
  assert.equal(isSafeListingPhotoPath('parts/B58 charge-pipe_01.webp'), true);
});

test('rejects URLs, traversal, absolute paths and control characters', () => {
  for (const path of ['https://evil.example/a.jpg', '../private.jpg', 'seller/../../private.jpg', '/absolute.jpg', 'seller\\\\part.jpg', 'seller/a.jpg?token=x', 'seller/\\u0000.jpg', '']) assert.equal(isSafeListingPhotoPath(path), false, String(path));
});

test('resolves safe paths only from the public listing photo bucket', () => {
  const calls = [];
  const client = { storage: { from(bucket) { calls.push(bucket); return { getPublicUrl(path) { return { data: { publicUrl: `https://cdn.example/${path}` } }; } }; } } };
  assert.equal(storefrontListingPhotoUrl(client, 'seller/part.jpg'), 'https://cdn.example/seller/part.jpg');
  assert.deepEqual(calls, ['listing-photos']);
  assert.equal(storefrontListingPhotoUrl(client, '../secret.jpg'), null);
});

test('rejects malformed or credential-bearing storage URLs', () => {
  const client = { storage: { from: () => ({ getPublicUrl: () => ({ data: { publicUrl: 'https://user:pass@example.com/a.jpg' } }) }) } };
  assert.equal(storefrontListingPhotoUrl(client, 'seller/part.jpg'), null);
  assert.equal(storefrontListingPhotoUrl(null, 'seller/part.jpg'), null);
});

test('creates concise accessible labels from listing titles', () => {
  assert.equal(storefrontListingPhotoLabel('  B58\\ncharge pipe '), 'B58 charge pipe listing photo');
  assert.equal(storefrontListingPhotoLabel(''), 'Part listing photo');
  assert.equal(storefrontListingPhotoLabel('A'.repeat(100)).length, 94);
});
