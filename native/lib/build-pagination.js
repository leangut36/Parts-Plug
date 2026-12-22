const DEFAULT_BUILD_PAGE_SIZE = 30;
const MAX_BUILD_PAGE_SIZE = 100;

// community_builds.id is a PostgreSQL UUID. Restrict cursor IDs to its
// canonical representation before interpolating them into a PostgREST filter.
function isBuildCursorId(value) {
  return typeof value === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

function buildPageCursor(rows) {
  if (!Array.isArray(rows) || rows.length === 0) return null;
  const last = rows[rows.length - 1];
  if (!last || !isBuildCursorId(last.id)) return null;
  const timestamp = Date.parse(last.created_at || '');
  if (!Number.isFinite(timestamp)) return null;
  return { createdAt: new Date(timestamp).toISOString(), id: last.id.toLowerCase() };
}

function buildPageFilter(cursor) {
  if (!cursor || !isBuildCursorId(cursor.id)) return null;
  const timestamp = Date.parse(cursor.createdAt || '');
  if (!Number.isFinite(timestamp)) return null;
  const id = cursor.id.toLowerCase();
  const createdAt = new Date(timestamp).toISOString();
  // UUID validation prevents commas, parentheses, quotes, and filter operators
  // from being injected into the PostgREST OR expression.
  return 'created_at.lt.' + createdAt +
    ',and(created_at.eq.' + createdAt + ',id.lt.' + id + ')';
}

// Turn a pageSize+1 database response into a UI page. The extra row is only a
// sentinel: it proves another page exists but is never rendered. The cursor is
// derived from the final visible row, so the next request cannot skip the
// sentinel or duplicate the boundary item.
function buildPageState(rows, pageSize = DEFAULT_BUILD_PAGE_SIZE) {
  const size = Number.isSafeInteger(pageSize) && pageSize > 0 && pageSize <= MAX_BUILD_PAGE_SIZE
    ? pageSize
    : DEFAULT_BUILD_PAGE_SIZE;
  const source = Array.isArray(rows) ? rows : [];
  const hasMore = source.length > size;
  const items = source.slice(0, size);
  return {
    items,
    hasMore,
    nextCursor: hasMore ? buildPageCursor(items) : null
  };
}

function mergeBuildPages(existing, incoming) {
  const byId = new Map();
  for (const row of [...(Array.isArray(existing) ? existing : []), ...(Array.isArray(incoming) ? incoming : [])]) {
    if (!row || !isBuildCursorId(row.id)) continue;
    // PostgreSQL UUID identity is case-insensitive. Normalize before deduping so
    // differently-cased copies from overlapping pages cannot appear twice.
    const id = row.id.toLowerCase();
    byId.set(id, { ...row, id });
  }
  return Array.from(byId.values()).sort((a, b) => {
    const at = Date.parse(a.created_at || '') || 0;
    const bt = Date.parse(b.created_at || '') || 0;
    return bt - at || String(b.id).localeCompare(String(a.id));
  });
}

module.exports = { DEFAULT_BUILD_PAGE_SIZE, MAX_BUILD_PAGE_SIZE, isBuildCursorId, buildPageCursor, buildPageFilter, buildPageState, mergeBuildPages };
