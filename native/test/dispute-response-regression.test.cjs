'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { disputeResponseState } = require('../lib/dispute-response');

test('open disputes wait for a seller response', () => {
  assert.deepEqual(disputeResponseState({status:'open'}), {kind:'waiting',timestamp:null,label:'Waiting for seller response'});
});
test('waiting disputes expose their opened time in ISO format', () => {
  assert.equal(disputeResponseState({status:'open',created_at:'2026-12-17T18:00:00Z'}).timestamp,'2026-12-17T18:00:00.000Z');
  assert.equal(disputeResponseState({status:'reviewing',createdAt:'2026-12-17T18:00:00-05:00'}).timestamp,'2026-12-17T23:00:00.000Z');
});
test('malformed opened times do not create a false timeline timestamp', () => {
  assert.equal(disputeResponseState({status:'open',created_at:'not-a-date'}).timestamp,null);
});
test('valid seller response timestamps are normalized', () => {
  assert.equal(disputeResponseState({status:'reviewing',seller_responded_at:'2026-12-17T18:00:00Z'}).timestamp,'2026-12-17T18:00:00.000Z');
  assert.equal(disputeResponseState({status:'reviewing',sellerRespondedAt:'2026-12-17T18:00:00Z'}).kind,'responded');
});
test('closed disputes stay closed even when response and opened timestamps exist', () => {
  for (const status of ['resolved','declined']) {
    assert.deepEqual(disputeResponseState({status,created_at:'2026-12-16T18:00:00Z',seller_responded_at:'2026-12-17T18:00:00Z'}), {kind:'closed',timestamp:null,label:'Dispute closed'});
  }
});
test('invalid response timestamps do not claim a seller responded', () => {
  assert.equal(disputeResponseState({status:'open',seller_responded_at:'invalid'}).kind,'waiting');
});
test('unknown states and missing disputes are not presented as active', () => {
  assert.equal(disputeResponseState(null),null);
  assert.equal(disputeResponseState({status:'mystery'}),null);
});
