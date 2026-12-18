const test = require('node:test');
const assert = require('node:assert/strict');
const { DEFAULT_BUILD_PAGE_SIZE, buildPageCursor, buildPageFilter, mergeBuildPages } = require('../lib/build-pagination');

test('uses a bounded page size', () => assert.equal(DEFAULT_BUILD_PAGE_SIZE, 30));

test('creates a stable timestamp and id cursor from the final row', () => {
  assert.deepEqual(buildPageCursor([{id:'a',created_at:'2026-12-18T10:00:00Z'},{id:'b',created_at:'2026-12-18T09:00:00-05:00'}]), {
    createdAt:'2026-12-18T14:00:00.000Z',id:'b'
  });
});

test('fails closed for empty or malformed cursor rows', () => {
  assert.equal(buildPageCursor([]),null);
  assert.equal(buildPageCursor([{id:'x',created_at:'bad'}]),null);
  assert.equal(buildPageFilter({id:'x',createdAt:'bad'}),null);
});

test('builds descending keyset filter using timestamp and id tie-breaker', () => {
  assert.equal(buildPageFilter({id:'abc',createdAt:'2026-12-18T10:00:00Z'}),
    'created_at.lt.2026-12-18T10:00:00.000Z,and(created_at.eq.2026-12-18T10:00:00.000Z,id.lt.abc)');
});

test('merges pages without duplicates and keeps deterministic descending order', () => {
  const first=[{id:'c',created_at:'2026-12-18T12:00:00Z'},{id:'b',created_at:'2026-12-18T11:00:00Z'}];
  const next=[{id:'b',created_at:'2026-12-18T11:00:00Z',title:'updated'},{id:'a',created_at:'2026-12-18T10:00:00Z'}];
  const merged=mergeBuildPages(first,next);
  assert.deepEqual(merged.map(x=>x.id),['c','b','a']);
  assert.equal(merged[1].title,'updated');
});

test('ignores invalid page records while merging', () => {
  assert.deepEqual(mergeBuildPages(null,[null,{id:'',created_at:'2026-12-18'},{id:'ok',created_at:'2026-12-18'}]).map(x=>x.id),['ok']);
});
