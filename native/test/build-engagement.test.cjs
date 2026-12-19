const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeBuildEngagement, buildLikeRequest } = require('../lib/build-engagement');

test('uses aggregate counts without requiring public liker identities', () => {
  const result = normalizeBuildEngagement([
    { build_id:'b1', like_count:'2' }, { build_id:'b2', like_count:0 }
  ], [{ build_id:'b1' }]);
  assert.deepEqual(result.counts, { b1:2, b2:0 });
  assert.deepEqual(result.likedIds, ['b1']);
});
test('ignores malformed counts and duplicate private liked ids', () => {
  const result = normalizeBuildEngagement([
    { build_id:'bad', like_count:'NaN' }, { build_id:'negative', like_count:-1 },
    null, { build_id:'valid', like_count:'4' }
  ], [{ build_id:'valid' }, { build_id:'valid' }, null, { build_id:3 }]);
  assert.deepEqual(result.counts, { valid:4 });
  assert.deepEqual(result.likedIds, ['valid']);
});
test('creates owner-scoped toggle requests and rejects incomplete identity', () => {
  assert.deepEqual(buildLikeRequest(' b1 ', ' u1 ', false), {
    table:'community_build_likes', operation:'insert', buildId:'b1', userId:'u1'
  });
  assert.equal(buildLikeRequest('b1', 'u1', true).operation, 'delete');
  assert.equal(buildLikeRequest('', 'u1', false), null);
  assert.equal(buildLikeRequest('b1', '', false), null);
});

test('reconciles successful like mutations from authoritative database rows', () => {
  const { reconcileBuildEngagement } = require('../lib/build-engagement');
  assert.deepEqual(reconcileBuildEngagement([{build_id:'b1',like_count:'7'}],[{build_id:'b1'}],'b1'),{likeCount:7,likedByViewer:true});
});
test('reconciliation defaults safely when the count RPC omits a build', () => {
  const { reconcileBuildEngagement } = require('../lib/build-engagement');
  assert.deepEqual(reconcileBuildEngagement([],[],'b1'),{likeCount:0,likedByViewer:false});
});
