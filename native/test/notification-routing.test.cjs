const test = require('node:test');
const assert = require('node:assert/strict');
const { notificationConversationTarget, findConversationForNotification } = require('../lib/notification-routing');

test('accepts only message notifications with a UUID listing ID', () => {
  assert.deepEqual(notificationConversationTarget({screen:'messages',listingId:'123e4567-e89b-12d3-a456-426614174000'}), {screen:'messages',listingId:'123e4567-e89b-12d3-a456-426614174000'});
});
test('rejects unrelated, malformed and missing notification payloads', () => {
  assert.equal(notificationConversationTarget(null), null);
  assert.equal(notificationConversationTarget({screen:'orders',listingId:'123e4567-e89b-12d3-a456-426614174000'}), null);
  assert.equal(notificationConversationTarget({screen:'messages',listingId:'not-a-uuid'}), null);
});
test('opens a conversation only when a listing maps to exactly one thread', () => {
  const target={screen:'messages',listingId:'123e4567-e89b-12d3-a456-426614174000'};
  const thread={key:'listing:buyer',listing_id:target.listingId,buyer:'buyer'};
  assert.equal(findConversationForNotification([thread],target),thread);
  assert.equal(findConversationForNotification([],target),null);
  assert.equal(findConversationForNotification([thread,{...thread,buyer:'other'}],target),null);
});
