const MAX_BUILD_TITLE = 60;
const MAX_BUILD_VEHICLE = 120;
const MAX_BUILD_DESCRIPTION = 1500;
const MAX_BUILD_PHOTOS = 5;

// Public build photos must be relative object keys in the owning user's
// Storage folder. This prevents one build from referencing another seller's
// gallery objects, even when both paths are otherwise syntactically safe.
function isSafeBuildPhotoPath(value) {
  if (typeof value !== 'string') return false;
  const path = value.trim();
  if (!path || path.length > 500 || path.startsWith('/') || path.includes('\\') ||
      /^(?:[a-z]+:|\/\/)/i.test(path) || /[?#%\s]/.test(path)) return false;
  const segments = path.split('/');
  return segments.every(segment => segment && segment !== '.' && segment !== '..' &&
    /^[A-Za-z0-9._-]+$/.test(segment));
}

function isOwnedBuildPhotoPath(value, owner) {
  if (!isSafeBuildPhotoPath(value) || typeof owner !== 'string' || !owner.trim()) return false;
  return value.trim().startsWith(owner.trim() + '/');
}

function normalizeBuild(row) {
  if (!row || typeof row.id !== 'string' || !row.id.trim() ||
      typeof row.owner !== 'string' || !row.owner.trim()) return null;
  const title = String(row.title || '').trim();
  const vehicle = String(row.vehicle || '').trim();
  if (!title || title.length > MAX_BUILD_TITLE || !vehicle || vehicle.length > MAX_BUILD_VEHICLE) return null;
  const photos = Array.isArray(row.photo_paths)
    ? row.photo_paths.filter(path => isOwnedBuildPhotoPath(path, row.owner)).map(path => path.trim()).slice(0, MAX_BUILD_PHOTOS)
    : [];
  return {
    id: row.id,
    owner: row.owner,
    title,
    vehicle,
    description: String(row.description || '').trim().slice(0, MAX_BUILD_DESCRIPTION),
    photoPaths: photos,
    createdAt: row.created_at || null
  };
}

function normalizeBuildSearchText(value) {
  return String(value || '')
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLocaleLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

// Prefer a close title/vehicle match over a description-only mention. Recency
// remains the tie-breaker so an equally relevant fresh build appears first.
function buildSearchRank(build, query) {
  const phrase = normalizeBuildSearchText(query);
  if (!phrase) return 0;
  const title = normalizeBuildSearchText(build.title);
  const vehicle = normalizeBuildSearchText(build.vehicle);
  if (title === phrase) return 0;
  if (title.startsWith(phrase)) return 1;
  if (title.includes(phrase)) return 2;
  if (vehicle === phrase) return 3;
  if (vehicle.includes(phrase)) return 4;
  return 5;
}

function filterBuilds(rows, query) {
  const phrase = normalizeBuildSearchText(query);
  const tokens = phrase.split(' ').filter(Boolean);
  const builds = (Array.isArray(rows) ? rows : []).map(normalizeBuild).filter(Boolean);
  const matching = tokens.length
    ? builds.filter(build => {
        const searchable = normalizeBuildSearchText([build.title, build.vehicle, build.description].join(' '));
        return tokens.every(token => searchable.includes(token));
      })
    : builds;
  return matching.sort((a, b) => {
    const rank = buildSearchRank(a, phrase) - buildSearchRank(b, phrase);
    if (rank) return rank;
    const at = Date.parse(a.createdAt || '') || 0;
    const bt = Date.parse(b.createdAt || '') || 0;
    return bt - at || a.id.localeCompare(b.id);
  });
}

// Group the public gallery by normalized vehicle identity. Groups are ranked by
// community activity (build count), then by the newest build, while each group
// preserves the relevance/recency ordering from filterBuilds().
function groupBuildsByVehicle(rows, query) {
  const groups = new Map();
  for (const build of filterBuilds(rows, query)) {
    const key = normalizeBuildSearchText(build.vehicle);
    if (!key) continue;
    if (!groups.has(key)) groups.set(key, { key, vehicle: build.vehicle, builds: [] });
    groups.get(key).builds.push(build);
  }
  return Array.from(groups.values()).sort((a, b) => {
    if (b.builds.length !== a.builds.length) return b.builds.length - a.builds.length;
    const at = Date.parse(a.builds[0]?.createdAt || '') || 0;
    const bt = Date.parse(b.builds[0]?.createdAt || '') || 0;
    return bt - at || a.key.localeCompare(b.key);
  });
}

// Match community projects against a selected garage vehicle using exact identity
// tokens (year/make/model, plus optional trim/engine). Description mentions never count.
function filterBuildsForVehicle(rows, vehicle) {
  if (!vehicle || typeof vehicle !== 'object') return [];
  const identity = [vehicle.year, vehicle.make, vehicle.model, vehicle.trim, vehicle.engine]
    .map(value => String(value || '').trim()).filter(Boolean);
  if (identity.length < 2) return [];
  const requiredTokens = identity.flatMap(value => normalizeBuildSearchText(value).split(' ').filter(Boolean));
  if (!requiredTokens.length) return [];
  return filterBuilds(rows, '').filter(build => {
    const candidateTokens = new Set(normalizeBuildSearchText(build.vehicle).split(' ').filter(Boolean));
    return requiredTokens.every(token => candidateTokens.has(token));
  });
}

function validateBuildDraft(draft) {
  const title = String(draft?.title || '').trim();
  const vehicle = String(draft?.vehicle || '').trim();
  const description = String(draft?.description || '').trim();
  if (!title || title.length > MAX_BUILD_TITLE) return { ok:false, error:'Build title must be 1–60 characters.' };
  if (!vehicle || vehicle.length > MAX_BUILD_VEHICLE) return { ok:false, error:'Vehicle must be 1–120 characters.' };
  if (description.length > MAX_BUILD_DESCRIPTION) return { ok:false, error:'Description must be 1,500 characters or fewer.' };
  return { ok:true, value:{ title, vehicle, description } };
}

function summarizeBuildEngagement(builds, likes, viewerId) {
  const rows = Array.isArray(builds) ? builds : [];
  const validBuildIds = new Set(rows.map(build => build && build.id).filter(id => typeof id === 'string' && id));
  const byBuild = new Map();
  const viewerLikes = new Set();
  for (const like of Array.isArray(likes) ? likes : []) {
    if (!like || typeof like.build_id !== 'string' || !validBuildIds.has(like.build_id) ||
        typeof like.user_id !== 'string' || !like.user_id) continue;
    if (!byBuild.has(like.build_id)) byBuild.set(like.build_id, new Set());
    byBuild.get(like.build_id).add(like.user_id);
    if (typeof viewerId === 'string' && viewerId && like.user_id === viewerId) viewerLikes.add(like.build_id);
  }
  return rows.map(build => ({
    ...build,
    likeCount: byBuild.get(build.id)?.size || 0,
    likedByViewer: viewerLikes.has(build.id)
  }));
}

module.exports = { MAX_BUILD_TITLE, MAX_BUILD_VEHICLE, MAX_BUILD_DESCRIPTION, MAX_BUILD_PHOTOS, isSafeBuildPhotoPath, isOwnedBuildPhotoPath, normalizeBuild, normalizeBuildSearchText, buildSearchRank, filterBuilds, filterBuildsForVehicle, groupBuildsByVehicle, summarizeBuildEngagement, validateBuildDraft };
