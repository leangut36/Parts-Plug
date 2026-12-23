'use strict';

function filterBuildsByCreator(builds, ownerId) {
  if (typeof ownerId !== 'string' || !ownerId.trim()) return Array.isArray(builds) ? builds : [];
  const target = ownerId.trim().toLowerCase();
  return (Array.isArray(builds) ? builds : []).filter(build =>
    typeof build?.owner === 'string' && build.owner.trim().toLowerCase() === target
  );
}

module.exports = { filterBuildsByCreator };
