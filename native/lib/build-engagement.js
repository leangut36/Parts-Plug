function normalizeBuildEngagement(countRows, ownRows) {
  const counts = {};
  const likedIds = [];
  for (const row of Array.isArray(countRows) ? countRows : []) {
    if (!row || typeof row.build_id !== 'string') continue;
    const count = Number(row.like_count);
    if (Number.isSafeInteger(count) && count >= 0) counts[row.build_id] = count;
  }
  for (const row of Array.isArray(ownRows) ? ownRows : []) {
    if (row && typeof row.build_id === 'string' && !likedIds.includes(row.build_id)) likedIds.push(row.build_id);
  }
  return { counts, likedIds };
}
function reconcileBuildEngagement(countRows, ownRows, buildId) {
  const normalized = normalizeBuildEngagement(countRows, ownRows);
  return { likeCount: normalized.counts[buildId] || 0, likedByViewer: normalized.likedIds.includes(buildId) };
}
function buildLikeRequest(buildId, userId, isLiked) {
  if (typeof buildId !== 'string' || !buildId.trim() || typeof userId !== 'string' || !userId.trim()) return null;
  return { table: 'community_build_likes', operation: isLiked ? 'delete' : 'insert', buildId: buildId.trim(), userId: userId.trim() };
}
module.exports = { normalizeBuildEngagement, reconcileBuildEngagement, buildLikeRequest };
