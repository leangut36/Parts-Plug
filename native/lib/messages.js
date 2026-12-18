const MAX_MESSAGE_LENGTH = 2000;
const MAX_PREVIEW_LENGTH = 96;

function validateMessage(value) {
  const body = String(value ?? '').trim();
  if (!body) return { ok: false, error: 'Write a message before sending.' };
  if (body.length > MAX_MESSAGE_LENGTH) return { ok: false, error: 'Messages must be 2,000 characters or fewer.' };
  return { ok: true, body };
}

function messagePreview(value, maxLength = MAX_PREVIEW_LENGTH) {
  const body = String(value ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').replace(/\s+/g, ' ').trim();
  const limit = Number.isInteger(maxLength) ? Math.max(1, Math.min(maxLength, MAX_MESSAGE_LENGTH)) : MAX_PREVIEW_LENGTH;
  if (!body) return 'No message preview available';
  if (body.length <= limit) return body;
  return body.slice(0, Math.max(1, limit - 1)).trimEnd() + '…';
}

function groupConversations(rows, userId, readMarkers = []) {
  const groups = new Map();
  const markers = new Map();
  for (const marker of Array.isArray(readMarkers) ? readMarkers : []) {
    if (marker?.listing_id && marker?.buyer) {
      const key = JSON.stringify([marker.listing_id, marker.buyer]);
      const timestamp = Date.parse(marker.last_read_at);
      if (Number.isFinite(timestamp)) markers.set(key, Math.max(markers.get(key) ?? 0, timestamp));
    }
  }
  for (const row of Array.isArray(rows) ? rows : []) {
    const timestamp = Date.parse(row?.created_at);
    if (!row || !row.listing_id || !row.buyer || !row.id || !Number.isFinite(timestamp)) continue;
    const key = JSON.stringify([row.listing_id, row.buyer]);
    const current = groups.get(key);
    if (!current) {
      groups.set(key, { key, listing_id: row.listing_id, buyer: row.buyer, latest: row, latestTimestamp: timestamp, count: 1, unreadCount: row.sender !== userId && timestamp > (markers.get(key) ?? 0) ? 1 : 0 });
      continue;
    }
    current.count += 1;
    if (row.sender !== userId && timestamp > (markers.get(key) ?? 0)) current.unreadCount += 1;
    if (timestamp > current.latestTimestamp) {
      current.latest = row;
      current.latestTimestamp = timestamp;
    }
  }
  return [...groups.values()].sort((a, b) => b.latestTimestamp - a.latestTimestamp)
    .map(({ latestTimestamp, ...thread }) => ({
      ...thread,
      title: thread.latest.listings?.title || 'PartsPlug listing',
      preview: messagePreview(thread.latest.body),
      sentByMe: thread.latest.sender === userId
    }));
}

// Merge overlapping refresh/realtime batches without rendering duplicate messages.
// Invalid timestamps are discarded; equal timestamps retain their first-seen order.
function sortThreadMessages(rows) {
  const seen = new Set();
  return (Array.isArray(rows) ? rows : [])
    .map((row, index) => ({ row, index, timestamp: Date.parse(row?.created_at) }))
    .filter(item => {
      const row = item.row;
      if (!row || typeof row.id !== 'string' || !row.id || typeof row.body !== 'string' ||
          !Number.isFinite(item.timestamp) || seen.has(row.id)) return false;
      seen.add(row.id);
      return true;
    })
    .sort((a, b) => a.timestamp - b.timestamp || a.index - b.index)
    .map(item => item.row);
}

module.exports = { validateMessage, messagePreview, groupConversations, sortThreadMessages, MAX_MESSAGE_LENGTH, MAX_PREVIEW_LENGTH };
