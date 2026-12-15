'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { isListingMessageInsert } = require('../lib/realtime-messages');

test('accepts a valid listing message insert event', () => {
  assert.equal(isListingMessageInsert({
    eventType: 'INSERT',
    new: { id: 'm1', listing_id: 'l1', buyer: 'b1', sender: 's1', body: 'hello' }
  }), true);
});

test('rejects updates and deletes', () => {
  for (const eventType of ['UPDATE', 'DELETE']) {
    assert.equal(isListingMessageInsert({
      eventType, new: { id: 'm1', listing_id: 'l1', buyer: 'b1', sender: 's1' }
    }), false);
  }
});

test('rejects missing or malformed payloads', () => {
  for (const payload of [null, {}, { eventType: 'INSERT' },
    { eventType: 'INSERT', new: { id: 'm1' } },
    { eventType: 'INSERT', new: { id: 4, listing_id: 'l1', buyer: 'b1', sender: 's1' } }
  ]) assert.equal(isListingMessageInsert(payload), false);
});
