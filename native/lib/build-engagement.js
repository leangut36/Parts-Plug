function normalizeBuildEngagement(rows, userId) {
  const counts = {};
  const likedIds = [];
  for (const row of Array.isArray(rows) ? rows : []) {
    if (!row || typeof row.build_id !== 'string') continue;
    counts[row.build_id] = (counts[row.build_id] || 0) + 1;
    if (userId && row.user_id === userId && !likedIds.includes(row.build_id)) likedIds.push(row.build_id);
  }
  return { counts, likedIds };
}
function buildLikeRequest(buildId, userId, isLiked) {
  if (typeof buildId !== 'string' || !buildId.trim() || typeof userId !== 'string' || !userId.trim()) return null;
  return { table: 'community_build_likes', operation: isLiked ? 'delete' : 'insert', buildId: buildId.trim(), userId: userId.trim() };
}
module.exports = { normalizeBuildEngagement, buildLikeRequest };
