'use strict';

function safePublicText(value, maxLength) {
  return typeof value === 'string'
    ? value.replace(/[\x00-\x1f\x7f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, maxLength)
    : '';
}

function indexPublicBuildCreators(rows) {
  const indexed = {};
  for (const row of Array.isArray(rows) ? rows : []) {
    const userId = typeof row?.user_id === 'string' ? row.user_id.trim() : '';
    if (!userId) continue;
    const profile = {
      displayName: safePublicText(row.display_name, 60),
      specialty: safePublicText(row.specialty, 60),
      bio: safePublicText(row.bio, 180)
    };
    if (profile.displayName || profile.specialty || profile.bio) indexed[userId] = profile;
  }
  return indexed;
}

function publicBuildCreatorDetails(ownerId, creators) {
  if (typeof ownerId !== 'string' || !ownerId.trim()) return { displayName: 'PartsPlug member', specialty: '', bio: '' };
  const profile = creators && creators[ownerId];
  if (typeof profile === 'string') return { displayName: safePublicText(profile, 60) || 'PartsPlug member', specialty: '', bio: '' };
  if (!profile || typeof profile !== 'object') return { displayName: 'PartsPlug member', specialty: '', bio: '' };
  return {
    displayName: safePublicText(profile.displayName, 60) || 'PartsPlug member',
    specialty: safePublicText(profile.specialty, 60),
    bio: safePublicText(profile.bio, 180)
  };
}

function publicBuildCreatorLabel(ownerId, creators) {
  return publicBuildCreatorDetails(ownerId, creators).displayName;
}

module.exports = { indexPublicBuildCreators, publicBuildCreatorLabel, publicBuildCreatorDetails };
