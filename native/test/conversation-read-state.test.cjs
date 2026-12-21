'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { conversationReadKey, unreadMessageCount, normalizeConversationReads } = require('../lib/conversation-read-state');

test('counts only incoming messages newer than the read marker', () => {
  const rows = [
    { sender: 'me', created_at: '2026-12-17T10:00:00Z' },
    { sender: 'other', created_at: '2026-12-17T10:01:00Z' },
    { sender: 'other', created_at: '2026-12-17T10:03:00Z' }
  ];
  assert.equal(unreadMessageCount(rows, 'me', '2026-12-17T10:02:00Z'), 1);
});

test('unread count handles missing, invalid and empty input safely', () => {
  assert.equal(unreadMessageCount(null, 'me', null), 0);
  assert.equal(unreadMessageCount([{ sender: 'other', created_at: 'bad' }], 'me', null), 0);
  assert.equal(unreadMessageCount([{ sender: 'other', created_at: '2026-12-17T10:00:00Z' }], null, null), 0);
});

test('conversation keys and read markers are normalized', () => {
  assert.equal(conversationReadKey('listing', 'buyer'), 'listing:buyer');
  assert.deepEqual(normalizeConversationReads([null, {}, { listing_id: 'l', buyer: 'b', last_read_at: 'bad' }, { listing_id: 'l', buyer: 'b', last_read_at: '2026-12-17T10:00:00Z' }]), [
    { listing_id: 'l', buyer: 'b', last_read_at: '2026-12-17T10:00:00Z' }
  ]);
});

test('keeps the newest read marker when refresh batches contain duplicates', () => {
  const older = { listing_id: 'listing-a', buyer: 'buyer-a', last_read_at: '2026-12-17T10:00:00Z' };
  const newer = { listing_id: 'listing-a', buyer: 'buyer-a', last_read_at: '2026-12-17T10:05:00Z' };
  const other = { listing_id: 'listing-b', buyer: 'buyer-a', last_read_at: '2026-12-17T10:02:00Z' };
  assert.deepEqual(normalizeConversationReads([older, other, newer]), [newer, other]);
});

test('rejects blank participant keys while preserving independent conversations', () => {
  const valid = { listing_id: 'listing-a', buyer: 'buyer-a', last_read_at: '2026-12-17T10:00:00Z' };
  assert.deepEqual(normalizeConversationReads([
    { ...valid, listing_id: ' ' }, { ...valid, buyer: '' }, valid,
    { ...valid, listing_id: 'listing-b' }
  ]), [valid, { ...valid, listing_id: 'listing-b' }]);
});
