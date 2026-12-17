const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeBuildEngagement, buildLikeRequest } = require('../lib/build-engagement');

test('aggregates public like counts and current-user liked build ids', () => {
  const result = normalizeBuildEngagement([
    { build_id:'b1', user_id:'u1' }, { build_id:'b1', user_id:'u2' },
    { build_id:'b2', user_id:'u1' }, { build_id:null, user_id:'u1' }
  ], 'u1');
  assert.deepEqual(result.counts, { b1:2, b2:1 });
  assert.deepEqual(result.likedIds, ['b1','b2']);
});
test('creates owner-scoped toggle requests and rejects incomplete identity', () => {
  assert.deepEqual(buildLikeRequest(' b1 ', ' u1 ', false), {
    table:'community_build_likes', operation:'insert', buildId:'b1', userId:'u1'
  });
  assert.equal(buildLikeRequest('b1', 'u1', true).operation, 'delete');
  assert.equal(buildLikeRequest('', 'u1', false), null);
  assert.equal(buildLikeRequest('b1', '', false), null);
});
