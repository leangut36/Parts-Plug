'use strict';

function normalizeText(value) {
  return String(value || '').normalize('NFKD').replace(/\p{M}/gu, '').toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim().replace(/\s+/g, ' ');
}
function vehicleTokens(value) { return normalizeText(value).split(' ').filter(Boolean); }

function rankBuildForVehicle(build, vehicle) {
  if (!build || !vehicle || typeof vehicle !== 'object') return null;
  const required = [vehicle.year, vehicle.make, vehicle.model].map(value => String(value || '').trim());
  if (required.some(value => !value)) return null;
  const tokens = new Set(vehicleTokens(build.vehicle));
  const base = required.flatMap(vehicleTokens);
  if (!base.every(token => tokens.has(token))) return null;
  const trim = vehicleTokens(vehicle.trim);
  const engine = vehicleTokens(vehicle.engine);
  const exactTrim = trim.length > 0 && trim.every(token => tokens.has(token));
  const exactEngine = engine.length > 0 && engine.every(token => tokens.has(token));
  return {
    score: 100 + (exactTrim ? 20 : 0) + (exactEngine ? 10 : 0),
    match: exactTrim && exactEngine ? 'year_make_model_trim_engine' : exactTrim ? 'year_make_model_trim' : exactEngine ? 'year_make_model_engine' : 'year_make_model',
    exactTrim, exactEngine
  };
}

// Similarity recommendations only; they do not certify mechanical fitment.
// Always compare the listing's declared fitment before buying a part.
function recommendBuildsForVehicle(rows, vehicle, limit = 12) {
  const safeLimit = Number.isSafeInteger(limit) && limit > 0 ? Math.min(limit, 50) : 12;
  const builds = (Array.isArray(rows) ? rows : []).filter(build =>
    build && typeof build.id === 'string' && typeof build.owner === 'string' &&
    typeof build.title === 'string' && typeof build.vehicle === 'string');
  return builds.map(build => {
    const vehicleMatch = rankBuildForVehicle(build, vehicle);
    return vehicleMatch ? { ...build, vehicleMatch } : null;
  }).filter(Boolean).sort((a, b) => {
    if (b.vehicleMatch.score !== a.vehicleMatch.score) return b.vehicleMatch.score - a.vehicleMatch.score;
    const at = Date.parse(a.created_at || a.createdAt || '') || 0;
    const bt = Date.parse(b.created_at || b.createdAt || '') || 0;
    return bt - at || a.id.localeCompare(b.id);
  }).slice(0, safeLimit);
}
module.exports = { rankBuildForVehicle, recommendBuildsForVehicle };
