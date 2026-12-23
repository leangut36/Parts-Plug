'use strict';

function publicBuildPortfolioSummary(ownerId, builds) {
  if (typeof ownerId !== 'string' || !ownerId.trim()) {
    return { projectCount: 0, vehicleCount: 0, photoCount: 0, latestBuildAt: null };
  }
  const owned = (Array.isArray(builds) ? builds : []).filter(build =>
    build && build.owner === ownerId.trim() && typeof build.id === 'string' && build.id.trim()
  );
  const vehicles = new Set();
  let photoCount = 0;
  let latest = null;
  for (const build of owned) {
    const vehicle = typeof build.vehicle === 'string' ? build.vehicle.replace(/\s+/g, ' ').trim().toLowerCase() : '';
    if (vehicle) vehicles.add(vehicle);
    if (Array.isArray(build.photoPaths)) {
      photoCount += build.photoPaths.filter(path => typeof path === 'string' && path.trim()).length;
    } else if (Array.isArray(build.photo_paths)) {
      photoCount += build.photo_paths.filter(path => typeof path === 'string' && path.trim()).length;
    }
    const timestamp = Date.parse(build.createdAt || build.created_at || '');
    if (Number.isFinite(timestamp) && (!latest || timestamp > latest.time)) {
      latest = { time: timestamp, value: new Date(timestamp).toISOString() };
    }
  }
  return {
    projectCount: owned.length,
    vehicleCount: vehicles.size,
    photoCount,
    latestBuildAt: latest?.value || null
  };
}

module.exports = { publicBuildPortfolioSummary };
