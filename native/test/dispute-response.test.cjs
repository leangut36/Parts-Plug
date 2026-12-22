'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { disputeResponseState, validTimestamp } = require('../lib/dispute-response');

test('open dispute without response remains waiting', () => {
  assert.deepEqual(disputeResponseState({status:'open'}), {kind:'waiting',timestamp:null,label:'Waiting for seller response'});
});
test('valid seller response is normalized to ISO timestamp', () => {
  assert.deepEqual(disputeResponseState({status:'reviewing',seller_responded_at:'2026-12-17T18:00:00Z'}), {kind:'responded',timestamp:'2026-12-17T18:00:00.000Z',label:'Seller responded'});
});
test('camel-case response timestamp is supported', () => {
  assert.equal(disputeResponseState({status:'reviewing',sellerRespondedAt:'2026-12-17T18:00:00Z'}).kind,'responded');
});
test('invalid seller response timestamp cannot falsely mark seller as responded', () => {
  const state = disputeResponseState({status:'reviewing',seller_responded_at:'invalid',created_at:'2026-12-18T10:00:00Z'});
  assert.deepEqual(state,{kind:'waiting',timestamp:'2026-12-18T10:00:00.000Z',label:'Waiting for seller response'});
});
test('invalid response and opening timestamps remain waiting without a timestamp', () => {
  assert.equal(disputeResponseState({status:'open',seller_responded_at:'invalid',created_at:'also-invalid'}).kind,'waiting');
  assert.equal(disputeResponseState({status:'open',seller_responded_at:'invalid',created_at:'also-invalid'}).timestamp,null);
});
test('closed disputes do not expose a response timestamp', () => {
  assert.deepEqual(disputeResponseState({status:'resolved',seller_responded_at:'2026-12-17T18:00:00Z'}),{kind:'closed',timestamp:null,label:'Dispute closed'});
});
test('unsupported and missing disputes return null', () => {
  assert.equal(disputeResponseState(null),null);
  assert.equal(disputeResponseState({status:'unknown'}),null);
});
test('timestamp parser rejects empty and malformed values', () => {
  assert.equal(validTimestamp(''),null);
  assert.equal(validTimestamp('not-a-date'),null);
  assert.equal(validTimestamp('2026-12-17T18:00:00Z'),'2026-12-17T18:00:00.000Z');
});

test('status matching ignores casing and surrounding whitespace', () => {
  assert.equal(disputeResponseState({status:' RESOLVED '}).kind, 'closed');
  assert.equal(disputeResponseState({status:' REVIEWING '}).kind, 'waiting');
});
