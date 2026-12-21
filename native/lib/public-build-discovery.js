'use strict';

// Rank public builds using deduplicated community engagement. Missing or malformed
// activity is treated as zero; recency and stable ID keep the gallery deterministic.
function rankPublicBuilds(builds, likes, options = {}) {
  const rows = Array.isArray(builds) ? builds.filter(row => row && typeof row.id === 'string' && row.id.trim()) : [];
  const cutoff = Number.isFinite(options.sinceMs) ? options.sinceMs : -Infinity;
  const buildIds = new Set(rows.map(row => row.id));
  const activity = new Map();
  for (const like of Array.isArray(likes) ? likes : []) {
    if (!like || typeof like.build_id !== 'string' || typeof like.user_id !== 'string' || !like.user_id.trim()) continue;
    if (!buildIds.has(like.build_id)) continue;
    if (!activity.has(like.build_id)) activity.set(like.build_id, new Set());
    activity.get(like.build_id).add(like.user_id);
  }
  return rows.map(build => {
    const created = Date.parse(build.created_at || '');
    const timestamp = Number.isFinite(created) ? created : 0;
    return { build, likeCount: activity.get(build.id)?.size || 0, createdAtMs: timestamp };
  }).filter(item => item.createdAtMs >= cutoff)
    .sort((a, b) => {
      if (b.likeCount !== a.likeCount) return b.likeCount - a.likeCount;
      if (b.createdAtMs !== a.createdAtMs) return b.createdAtMs - a.createdAtMs;
      return a.build.id.localeCompare(b.build.id);
    });
}

function summarizePublicBuilds(ranked) {
  const rows = Array.isArray(ranked) ? ranked : [];
  const uniqueOwners = new Set(rows.map(item => item?.build?.owner).filter(value => typeof value === 'string' && value.trim()));
  return {
    buildCount: rows.length,
    creatorCount: uniqueOwners.size,
    totalLikes: rows.reduce((sum, item) => sum + (Number.isSafeInteger(item?.likeCount) && item.likeCount > 0 ? item.likeCount : 0), 0),
    mostLikedBuildId: rows[0]?.build?.id || null
  };
}

function rankBuildsByEngagement(builds, likeCounts, sort = 'newest') {
  const rows = Array.isArray(builds) ? builds.filter(row => row && typeof row.id === 'string' && row.id.trim()) : [];
  const counts = likeCounts && typeof likeCounts === 'object' ? likeCounts : {};
  return rows.slice().sort((a, b) => {
    if (sort === 'popular') {
      const aCount = Number.isSafeInteger(counts[a.id]) && counts[a.id] >= 0 ? counts[a.id] : 0;
      const bCount = Number.isSafeInteger(counts[b.id]) && counts[b.id] >= 0 ? counts[b.id] : 0;
      if (bCount !== aCount) return bCount - aCount;
    }
    const aTime = Date.parse(a.created_at || '') || 0;
    const bTime = Date.parse(b.created_at || '') || 0;
    if (bTime !== aTime) return bTime - aTime;
    return a.id.localeCompare(b.id);
  });
}

module.exports = { rankPublicBuilds, summarizePublicBuilds, rankBuildsByEngagement };
