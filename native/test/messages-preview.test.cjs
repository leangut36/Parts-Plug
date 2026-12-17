const test = require('node:test');
const assert = require('node:assert/strict');
const { messagePreview, groupConversations, MAX_PREVIEW_LENGTH } = require('../lib/messages');

test('conversation previews collapse whitespace and line breaks', () => {
  assert.equal(messagePreview('  Is this\n still available?  '), 'Is this still available?');
});
test('conversation previews truncate long messages without exceeding the limit', () => {
  const preview = messagePreview('x'.repeat(2000));
  assert.equal(preview.length, MAX_PREVIEW_LENGTH);
  assert.equal(preview.endsWith('…'), true);
});
test('conversation previews remove control characters and handle empty content', () => {
  assert.equal(messagePreview('hello\u0000\u0007world'), 'helloworld');
  assert.equal(messagePreview(' \n '), 'No message preview available');
});
test('grouped inbox uses compact preview while retaining full latest message', () => {
  const body = 'A'.repeat(150);
  const [thread] = groupConversations([{id:'m1',listing_id:'l1',buyer:'b1',sender:'s1',body,created_at:'2026-12-17T00:00:00Z'}], 's1');
  assert.equal(thread.preview.length, MAX_PREVIEW_LENGTH);
  assert.equal(thread.latest.body, body);
});
