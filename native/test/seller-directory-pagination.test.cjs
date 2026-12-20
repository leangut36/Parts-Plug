const test = require('node:test');
const assert = require('node:assert/strict');
const { SELLER_DIRECTORY_PAGE_SIZE, sellerDirectoryPageRange, mergeSellerDirectoryPages } = require('../lib/seller-directory-pagination');

test('uses stable non-overlapping 50-seller pages', () => {
  assert.equal(SELLER_DIRECTORY_PAGE_SIZE, 50);
  assert.deepEqual(sellerDirectoryPageRange(0), { from: 0, to: 49 });
  assert.deepEqual(sellerDirectoryPageRange(1), { from: 50, to: 99 });
});

test('normalizes invalid page input and bounds custom page size', () => {
  assert.deepEqual(sellerDirectoryPageRange(-1), { from: 0, to: 49 });
  assert.deepEqual(sellerDirectoryPageRange(2, 1000), { from: 100, to: 149 });
});

test('merges later pages without duplicate seller identities', () => {
  const first = [{user_id:'a',display_name:'Alpha'}, {user_id:'b',display_name:'Beta'}];
  const next = [{user_id:'b',display_name:'Beta updated'}, {user_id:'c',display_name:'Charlie'}];
  assert.deepEqual(mergeSellerDirectoryPages(first, next), [first[0], first[1], next[1]]);
});

test('ignores malformed rows and preserves the first occurrence', () => {
  assert.deepEqual(mergeSellerDirectoryPages([{user_id:'a'}, null, {user_id:''}], [{user_id:'a',display_name:'Duplicate'}, {user_id:'b'}]), [{user_id:'a'}, {user_id:'b'}]);
});

test('seller directory query uses a unique user_id tie-breaker for stable offset pages', () => {
  const source = require('node:fs').readFileSync(require('node:path').join(__dirname, '../SellerDirectory.js'), 'utf8');
  assert.match(source, /\.order\('display_name', \{ ascending: true \}\)\.order\('user_id', \{ ascending: true \}\)\.range\(0, SELLER_DIRECTORY_PAGE_SIZE - 1\)/);
  assert.match(source, /\.order\('display_name', \{ ascending: true \}\)\s*\.order\('user_id', \{ ascending: true \}\)\s*\.range\(range\.from, range\.to\)/);
});
