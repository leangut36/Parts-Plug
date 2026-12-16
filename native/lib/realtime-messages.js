'use strict';

function isListingMessageInsert(payload, userId) {
  if (!payload || payload.eventType !== 'INSERT' || typeof userId !== 'string' || !userId) return false;
  const row = payload.new;
  return Boolean(
    row &&
    typeof row.id === 'string' && row.id &&
    typeof row.listing_id === 'string' && row.listing_id &&
    typeof row.buyer === 'string' && row.buyer &&
    typeof row.sender === 'string' && row.sender &&
    row.buyer !== row.sender &&
    (row.buyer === userId || row.sender === userId) &&
    typeof row.body === 'string' &&
    row.body.length > 0 &&
    typeof row.created_at === 'string'
  );
}

module.exports = { isListingMessageInsert };
