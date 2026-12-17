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
  return (Array.isArray(rows) ? rows : []).filter(row =>
    row && row.listing_id && row.buyer && row.last_read_at && Number.isFinite(Date.parse(row.last_read_at))
  );
}

module.exports = { conversationReadKey, unreadMessageCount, normalizeConversationReads };
