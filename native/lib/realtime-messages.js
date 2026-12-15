'use strict';

function isListingMessageInsert(payload) {
  if (!payload || payload.eventType !== 'INSERT') return false;
  const row = payload.new;
  return Boolean(
    row &&
    typeof row.id === 'string' &&
    typeof row.listing_id === 'string' &&
    typeof row.buyer === 'string' &&
    typeof row.sender === 'string'
  );
}

module.exports = { isListingMessageInsert };
