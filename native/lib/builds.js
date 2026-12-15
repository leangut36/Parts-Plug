const MAX_BUILD_TITLE = 60;
const MAX_BUILD_VEHICLE = 120;
const MAX_BUILD_DESCRIPTION = 1500;
const MAX_BUILD_PHOTOS = 5;

function normalizeBuild(row) {
  if (!row || typeof row.id !== 'string' || typeof row.owner !== 'string') return null;
  const title = String(row.title || '').trim();
  const vehicle = String(row.vehicle || '').trim();
  if (!title || !vehicle) return null;
  const photos = Array.isArray(row.photo_paths)
    ? row.photo_paths.filter(path => typeof path === 'string' && path.trim()).slice(0, MAX_BUILD_PHOTOS)
    : [];
  return {
    id: row.id,
    owner: row.owner,
    title,
    vehicle,
    description: String(row.description || '').trim(),
    photoPaths: photos,
    createdAt: row.created_at || null
  };
}

// Search is accent-insensitive and treats punctuation as separators so queries
// such as "BMW X3", "BMW-X3", and "bmw x3" behave consistently.
function normalizeBuildSearchText(value) {
  return String(value || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

function filterBuilds(rows, query) {
  const tokens = normalizeBuildSearchText(query).split(' ').filter(Boolean);
  const builds = (Array.isArray(rows) ? rows : []).map(normalizeBuild).filter(Boolean);
  const matching = tokens.length
    ? builds.filter(build => {
        const searchable = normalizeBuildSearchText([build.title, build.vehicle, build.description].join(' '));
        return tokens.every(token => searchable.includes(token));
      })
    : builds;
  return matching.sort((a, b) => {
    const at = Date.parse(a.createdAt || '') || 0;
    const bt = Date.parse(b.createdAt || '') || 0;
    return bt - at;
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

module.exports = { MAX_BUILD_TITLE, MAX_BUILD_VEHICLE, MAX_BUILD_DESCRIPTION, MAX_BUILD_PHOTOS, normalizeBuild, normalizeBuildSearchText, filterBuilds, validateBuildDraft };
