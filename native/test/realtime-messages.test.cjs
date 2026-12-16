'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { isListingMessageInsert } = require('../lib/realtime-messages');

const event = (overrides = {}) => ({
  eventType: 'INSERT',
  new: {
    id: 'm1', listing_id: 'l1', buyer: 'buyer-1', sender: 'seller-1',
    body: 'hello', created_at: '2026-12-16T01:00:00Z',
    ...overrides
  }
});

test('accepts an insert for either authenticated conversation participant', () => {
  assert.equal(isListingMessageInsert(event(), 'buyer-1'), true);
  assert.equal(isListingMessageInsert(event(), 'seller-1'), true);
});

test('rejects inserts for users outside the conversation', () => {
  assert.equal(isListingMessageInsert(event(), 'stranger'), false);
});

test('rejects updates and deletes', () => {
  for (const eventType of ['UPDATE', 'DELETE']) {
    assert.equal(isListingMessageInsert({ ...event(), eventType }, 'buyer-1'), false);
  }
});

test('rejects malformed rows, empty bodies and missing timestamps', () => {
  for (const payload of [
    null, {}, { eventType: 'INSERT' },
    event({ id: 4 }), event({ body: '' }), event({ created_at: null }),
    event({ buyer: 'same', sender: 'same' })
  ]) assert.equal(isListingMessageInsert(payload, 'buyer-1'), false);
});

test('requires an authenticated participant id', () => {
  assert.equal(isListingMessageInsert(event(), ''), false);
  assert.equal(isListingMessageInsert(event(), null), false);
});
