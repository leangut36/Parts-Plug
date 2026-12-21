'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { rankPublicBuilds, summarizePublicBuilds } = require('../lib/public-build-discovery');

const builds = [
  { id: 'older', owner: 'a', created_at: '2026-12-01T00:00:00Z' },
  { id: 'popular', owner: 'b', created_at: '2026-12-10T00:00:00Z' },
  { id: 'new', owner: 'a', created_at: '2026-12-18T00:00:00Z' }
];

test('ranks public builds by unique community likes, then recency', () => {
  const ranked = rankPublicBuilds(builds, [
    { build_id: 'older', user_id: 'u1' },
    { build_id: 'popular', user_id: 'u1' },
    { build_id: 'popular', user_id: 'u2' },
    { build_id: 'popular', user_id: 'u2' }
  ]);
  assert.deepEqual(ranked.map(item => [item.build.id, item.likeCount]), [['popular', 2], ['older', 1], ['new', 0]]);
});

test('ignores likes for unknown builds and malformed identities', () => {
  const ranked = rankPublicBuilds(builds, [
    { build_id: 'missing', user_id: 'u1' },
    { build_id: 'new', user_id: '' },
    null
  ]);
  assert.equal(ranked.every(item => item.likeCount === 0), true);
});

test('supports a recent-build window and excludes invalid dates when a cutoff is supplied', () => {
  const ranked = rankPublicBuilds([...builds, { id: 'bad-date', owner: 'c', created_at: 'not-a-date' }], [], {
    sinceMs: Date.parse('2026-12-05T00:00:00Z')
  });
  assert.deepEqual(ranked.map(item => item.build.id), ['new', 'popular']);
});

test('summarizes creators and engagement without exposing liker identities', () => {
  const summary = summarizePublicBuilds(rankPublicBuilds(builds, [
    { build_id: 'popular', user_id: 'u1' },
    { build_id: 'popular', user_id: 'u2' },
    { build_id: 'older', user_id: 'u3' }
  ]));
  assert.deepEqual(summary, { buildCount: 3, creatorCount: 2, totalLikes: 3, mostLikedBuildId: 'popular' });
});

test('returns a safe empty summary for missing input', () => {
  assert.deepEqual(summarizePublicBuilds(null), { buildCount: 0, creatorCount: 0, totalLikes: 0, mostLikedBuildId: null });
});

test('ranks the loaded gallery by live aggregate likes and keeps newest as the default', () => {
  const { rankBuildsByEngagement } = require('../lib/public-build-discovery');
  const counts = { older: 8, popular: 8, new: 1 };
  assert.deepEqual(rankBuildsByEngagement(builds, counts, 'popular').map(row => row.id), ['popular', 'older', 'new']);
  assert.deepEqual(rankBuildsByEngagement(builds, counts).map(row => row.id), ['new', 'popular', 'older']);
});

test('treats missing or malformed aggregate counts as zero and sorts deterministically', () => {
  const { rankBuildsByEngagement } = require('../lib/public-build-discovery');
  const rows = [{ id: 'b', created_at: 'bad' }, { id: 'a', created_at: 'bad' }];
  assert.deepEqual(rankBuildsByEngagement(rows, { b: -2, a: '99' }, 'popular').map(row => row.id), ['a', 'b']);
});

test('scales engagement indexing linearly across a large build and like set', () => {
  const manyBuilds = Array.from({ length: 1200 }, (_, i) => ({ id: `build-${i}`, created_at: '2026-12-20T00:00:00Z' }));
  const manyLikes = Array.from({ length: 12000 }, (_, i) => ({ build_id: `build-${i % 1200}`, user_id: `user-${i}` }));
  const ranked = rankPublicBuilds(manyBuilds, manyLikes);
  assert.equal(ranked.length, 1200);
  assert.equal(ranked[0].likeCount, 10);
  assert.equal(ranked.every(item => item.likeCount === 10), true);
});
