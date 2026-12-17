'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { STOREFRONT_PAGE_SIZE, storefrontPageRange, mergeStorefrontPages } = require('../lib/storefront-pagination');

test('creates bounded zero-based inclusive page ranges', () => {
  assert.deepEqual(storefrontPageRange(0), { from: 0, to: 19 });
  assert.deepEqual(storefrontPageRange(2), { from: 40, to: 59 });
  assert.equal(STOREFRONT_PAGE_SIZE, 20);
  assert.deepEqual(storefrontPageRange(-1), { from: 0, to: 19 });
});

test('merges pages without duplicate listing IDs and keeps the latest fetched version', () => {
  const result = mergeStorefrontPages([{ id: 'a', title: 'old' }, { id: 'b' }], [{ id: 'a', title: 'updated' }, { id: 'c' }]);
  assert.deepEqual(result, [{ id: 'a', title: 'updated' }, { id: 'b' }, { id: 'c' }]);
});

test('ignores malformed rows and tolerates missing page arrays', () => {
  assert.deepEqual(mergeStorefrontPages(null, [null, {}, { id: 0 }, { id: 0, title: 'valid' }]), [{ id: 0, title: 'valid' }]);
});
