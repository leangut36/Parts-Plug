'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { disputeResponseState } = require('../lib/dispute-response');

test('open disputes wait for a seller response', () => {
  assert.deepEqual(disputeResponseState({status:'open'}), {kind:'waiting',timestamp:null,label:'Waiting for seller response'});
});
test('valid seller response timestamps are normalized', () => {
  assert.equal(disputeResponseState({status:'reviewing',seller_responded_at:'2026-12-17T18:00:00Z'}).timestamp,'2026-12-17T18:00:00.000Z');
  assert.equal(disputeResponseState({status:'reviewing',sellerRespondedAt:'2026-12-17T18:00:00Z'}).kind,'responded');
});
test('closed disputes stay closed even when a response timestamp exists', () => {
  for (const status of ['resolved','declined']) {
    assert.deepEqual(disputeResponseState({status,seller_responded_at:'2026-12-17T18:00:00Z'}), {kind:'closed',timestamp:null,label:'Dispute closed'});
  }
});
test('invalid response timestamps do not claim a seller responded', () => {
  assert.equal(disputeResponseState({status:'open',seller_responded_at:'invalid'}).kind,'waiting');
});
test('unknown states and missing disputes are not presented as active', () => {
  assert.equal(disputeResponseState(null),null);
  assert.equal(disputeResponseState({status:'mystery'}),null);
});
