'use strict';

function indexPublicBuildCreators(rows) {
  const indexed = {};
  for (const row of Array.isArray(rows) ? rows : []) {
    const userId = typeof row?.user_id === 'string' ? row.user_id.trim() : '';
    if (!userId) continue;
    const displayName = typeof row.display_name === 'string'
      ? row.display_name.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 60)
      : '';
    if (displayName) indexed[userId] = displayName;
  }
  return indexed;
}

function publicBuildCreatorLabel(ownerId, creators) {
  if (typeof ownerId !== 'string' || !ownerId.trim()) return 'PartsPlug member';
  const label = creators && typeof creators[ownerId] === 'string' ? creators[ownerId].trim() : '';
  return label || 'PartsPlug member';
}

module.exports = { indexPublicBuildCreators, publicBuildCreatorLabel };
