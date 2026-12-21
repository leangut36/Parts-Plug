'use strict';

function conversationReadKey(listingId, buyerId) {
  return String(listingId || '') + ':' + String(buyerId || '');
}

function unreadMessageCount(messages, userId, lastReadAt) {
  if (!userId) return 0;
  const cutoff = lastReadAt ? Date.parse(lastReadAt) : 0;
  return (Array.isArray(messages) ? messages : []).filter(message => {
    if (!message || message.sender === userId || !message.created_at) return false;
    const created = Date.parse(message.created_at);
    return Number.isFinite(created) && created > (Number.isFinite(cutoff) ? cutoff : 0);
  }).length;
}

function normalizeConversationReads(rows) {
  const latestByConversation = new Map();
  for (const row of Array.isArray(rows) ? rows : []) {
    if (!row || typeof row.listing_id !== 'string' || !row.listing_id.trim() ||
        typeof row.buyer !== 'string' || !row.buyer.trim()) continue;
    const timestamp = Date.parse(row.last_read_at);
    if (!Number.isFinite(timestamp)) continue;
    const key = JSON.stringify([row.listing_id, row.buyer]);
    const previous = latestByConversation.get(key);
    if (!previous || timestamp > previous.timestamp) latestByConversation.set(key, { row, timestamp });
  }
  return [...latestByConversation.values()].map(item => item.row);
}

module.exports = { conversationReadKey, unreadMessageCount, normalizeConversationReads };
