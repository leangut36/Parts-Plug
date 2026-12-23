function filterFollowedSellers(sellers, followedIds, enabled = false) {
  const rows = Array.isArray(sellers) ? sellers : [];
  if (!enabled) return rows;
  const ids = new Set((Array.isArray(followedIds) ? followedIds : [])
    .filter(id => typeof id === 'string' && id.trim())
    .map(id => id.trim()));
  return rows.filter(seller => seller && typeof seller.userId === 'string' && ids.has(seller.userId));
}

module.exports = { filterFollowedSellers };
