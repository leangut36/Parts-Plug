const test = require('node:test');
const assert = require('node:assert/strict');
const { DEFAULT_BUILD_PAGE_SIZE, isBuildCursorId, buildPageCursor, buildPageFilter, buildPageState, mergeBuildPages } = require('../lib/build-pagination');

const ID_A = '00000000-0000-4000-8000-00000000000a';
const ID_B = '00000000-0000-4000-8000-00000000000b';
const ID_C = '00000000-0000-4000-8000-00000000000c';

test('uses a bounded page size', () => assert.equal(DEFAULT_BUILD_PAGE_SIZE, 30));

test('accepts canonical PostgreSQL UUID cursor IDs only', () => {
  assert.equal(isBuildCursorId(ID_A), true);
  assert.equal(isBuildCursorId(ID_A.toUpperCase()), true);
  assert.equal(isBuildCursorId('abc'), false);
  assert.equal(isBuildCursorId('00000000-0000-4000-8000-00000000000a),or(id.eq.*)'), false);
});

test('creates a stable timestamp and normalized UUID cursor from the final row', () => {
  assert.deepEqual(buildPageCursor([{id:ID_A,created_at:'2026-12-18T10:00:00Z'},{id:ID_B.toUpperCase(),created_at:'2026-12-18T09:00:00-05:00'}]), {
    createdAt:'2026-12-18T14:00:00.000Z',id:ID_B
  });
});

test('fails closed for empty, malformed, or injected cursor rows', () => {
  assert.equal(buildPageCursor([]),null);
  assert.equal(buildPageCursor([{id:'not-a-uuid',created_at:'2026-12-18T10:00:00Z'}]),null);
  assert.equal(buildPageCursor([{id:ID_A,created_at:'bad'}]),null);
  assert.equal(buildPageFilter({id:'not-a-uuid',createdAt:'2026-12-18T10:00:00Z'}),null);
  assert.equal(buildPageFilter({id:ID_A + '),or(id.eq.*)',createdAt:'2026-12-18T10:00:00Z'}),null);
});

test('builds descending keyset filter using timestamp and UUID tie-breaker', () => {
  assert.equal(buildPageFilter({id:ID_A,createdAt:'2026-12-18T10:00:00Z'}),
    'created_at.lt.2026-12-18T10:00:00.000Z,and(created_at.eq.2026-12-18T10:00:00.000Z,id.lt.' + ID_A + ')');
});

test('merges pages without duplicates and keeps deterministic descending order', () => {
  const first=[{id:ID_C,created_at:'2026-12-18T12:00:00Z'},{id:ID_B,created_at:'2026-12-18T11:00:00Z'}];
  const next=[{id:ID_B,created_at:'2026-12-18T11:00:00Z',title:'updated'},{id:ID_A,created_at:'2026-12-18T10:00:00Z'}];
  const merged=mergeBuildPages(first,next);
  assert.deepEqual(merged.map(x=>x.id),[ID_C,ID_B,ID_A]);
  assert.equal(merged[1].title,'updated');
});

test('ignores invalid page records while merging', () => {
  assert.deepEqual(mergeBuildPages(null,[null,{id:'',created_at:'2026-12-18'},{id:ID_A,created_at:'2026-12-18'}]).map(x=>x.id),[ID_A]);
});

test('merges UUID identities case-insensitively across overlapping pages', () => {
  const lower = { id: ID_A, created_at: '2026-12-18T10:00:00Z', title: 'Original' };
  const upper = { id: ID_A.toUpperCase(), created_at: '2026-12-18T10:00:00Z', title: 'Latest copy' };
  const merged = mergeBuildPages([lower], [upper]);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].id, ID_A);
  assert.equal(merged[0].title, 'Latest copy');
});

test('rejects malformed build IDs while merging pages', () => {
  const merged = mergeBuildPages([], [
    { id: 'not-a-uuid', created_at: '2026-12-18T10:00:00Z' },
    { id: ID_A, created_at: '2026-12-18T09:00:00Z' }
  ]);
  assert.deepEqual(merged.map(row => row.id), [ID_A]);
});

test('uses the extra database row only as a has-more sentinel', () => {
  const page = buildPageState([
    {id:ID_C,created_at:'2026-12-18T12:00:00Z'},
    {id:ID_B,created_at:'2026-12-18T11:00:00Z'},
    {id:ID_A,created_at:'2026-12-18T10:00:00Z'}
  ], 2);
  assert.deepEqual(page.items.map(row => row.id), [ID_C, ID_B]);
  assert.equal(page.hasMore, true);
  assert.deepEqual(page.nextCursor, {createdAt:'2026-12-18T11:00:00.000Z',id:ID_B});
});

test('returns no cursor for the final page and safely defaults invalid page sizes', () => {
  const rows = [{id:ID_A,created_at:'2026-12-18T10:00:00Z'}];
  assert.deepEqual(buildPageState(rows, 2), {items:rows,hasMore:false,nextCursor:null});
  const invalidSize = buildPageState(rows, 0);
  assert.deepEqual(invalidSize, {items:rows,hasMore:false,nextCursor:null});
});

test('never renders the sentinel even when the page size is one', () => {
  const page = buildPageState([
    {id:ID_C,created_at:'2026-12-18T12:00:00Z'},
    {id:ID_B,created_at:'2026-12-18T11:00:00Z'}
  ], 1);
  assert.deepEqual(page.items.map(row => row.id), [ID_C]);
  assert.equal(page.nextCursor.id, ID_C);
});
