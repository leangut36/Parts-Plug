'use strict';

function publicBuildPortfolioSummary(ownerId, builds) {
  const empty = { projectCount: 0, vehicleCount: 0, photoCount: 0, latestBuildAt: null, qualityPercent: 0, completeProjectCount: 0, needsWorkCount: 0, nextAction: null };
  if (typeof ownerId !== 'string' || !ownerId.trim()) return empty;
  const owned = (Array.isArray(builds) ? builds : []).filter(build =>
    build && build.owner === ownerId.trim() && typeof build.id === 'string' && build.id.trim()
  );
  const vehicles = new Set();
  let photoCount = 0;
  let latest = null;
  let completeProjectCount = 0;
  let missingVehicle = 0, missingDescription = 0, missingPhotos = 0, missingTitle = 0;
  for (const build of owned) {
    const title = typeof build.title === 'string' && build.title.trim();
    const vehicle = typeof build.vehicle === 'string' ? build.vehicle.replace(/\s+/g, ' ').trim().toLowerCase() : '';
    const description = typeof build.description === 'string' && build.description.trim();
    const photos = Array.isArray(build.photoPaths) ? build.photoPaths.filter(path => typeof path === 'string' && path.trim())
      : Array.isArray(build.photo_paths) ? build.photo_paths.filter(path => typeof path === 'string' && path.trim()) : [];
    if (vehicle) vehicles.add(vehicle);
    photoCount += photos.length;
    if (!title) missingTitle++;
    if (!vehicle) missingVehicle++;
    if (!description) missingDescription++;
    if (!photos.length) missingPhotos++;
    if (title && vehicle && description && photos.length) completeProjectCount++;
    const timestamp = Date.parse(build.createdAt || build.created_at || '');
    if (Number.isFinite(timestamp) && (!latest || timestamp > latest.time)) latest = { time: timestamp, value: new Date(timestamp).toISOString() };
  }
  const totalChecks = owned.length * 4;
  const completedChecks = totalChecks - missingTitle - missingVehicle - missingDescription - missingPhotos;
  const priority = ['photos', 'vehicle', 'description', 'title'];
  const recommendations = [
    { key: 'photos', missing: missingPhotos, label: 'Add at least one photo to each project' },
    { key: 'vehicle', missing: missingVehicle, label: 'Add the exact vehicle to each project' },
    { key: 'description', missing: missingDescription, label: 'Add a build description' },
    { key: 'title', missing: missingTitle, label: 'Give each project a clear title' }
  ].filter(item => item.missing > 0).sort((a, b) => b.missing - a.missing || priority.indexOf(a.key) - priority.indexOf(b.key));
  return {
    projectCount: owned.length, vehicleCount: vehicles.size, photoCount,
    latestBuildAt: latest?.value || null,
    qualityPercent: totalChecks ? Math.round(completedChecks / totalChecks * 100) : 0,
    completeProjectCount, needsWorkCount: owned.length - completeProjectCount,
    nextAction: recommendations[0] ? { key: recommendations[0].key, label: recommendations[0].label, affected: recommendations[0].missing } : null
  };
}

module.exports = { publicBuildPortfolioSummary };
