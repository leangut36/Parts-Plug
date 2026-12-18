const DEFAULT_BUILD_PAGE_SIZE = 30;

function buildPageCursor(rows) {
  if (!Array.isArray(rows) || rows.length === 0) return null;
  const last = rows[rows.length - 1];
  if (!last || typeof last.id !== 'string' || !last.id.trim()) return null;
  const timestamp = Date.parse(last.created_at || '');
  if (!Number.isFinite(timestamp)) return null;
  return { createdAt: new Date(timestamp).toISOString(), id: last.id };
}

function buildPageFilter(cursor) {
  if (!cursor || typeof cursor.id !== 'string' || !cursor.id.trim()) return null;
  const timestamp = Date.parse(cursor.createdAt || '');
  if (!Number.isFinite(timestamp)) return null;
  // PostgREST OR filter for descending (created_at, id) keyset pagination.
  return 'created_at.lt.' + new Date(timestamp).toISOString() +
    ',and(created_at.eq.' + new Date(timestamp).toISOString() + ',id.lt.' + cursor.id + ')';
}

function mergeBuildPages(existing, incoming) {
  const byId = new Map();
  for (const row of [...(Array.isArray(existing) ? existing : []), ...(Array.isArray(incoming) ? incoming : [])]) {
    if (row && typeof row.id === 'string' && row.id.trim()) byId.set(row.id, row);
  }
  return Array.from(byId.values()).sort((a, b) => {
    const at = Date.parse(a.created_at || '') || 0;
    const bt = Date.parse(b.created_at || '') || 0;
    return bt - at || String(b.id).localeCompare(String(a.id));
  });
}

module.exports = { DEFAULT_BUILD_PAGE_SIZE, buildPageCursor, buildPageFilter, mergeBuildPages };
